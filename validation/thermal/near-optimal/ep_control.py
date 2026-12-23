"""Near-optimal designs, step 5: the same EnergyPlus rooms as step 2, but EnergyPlus opens the windows and lowers the blinds itself, by the app's
rules and on its own temperatures (inputs of control.js). Runs through EnergyPlus's Python interface (pyenergyplus), which must be importable.

When the rules are applied (CONTROL): 'hour', at the start of each hour from the mean air temperature of the hour before; 'end', at the start of each hour from the
temperature at the end of the hour before, closest to the app, whose hourly temperature stands for the end of the hour; 'step', every 10 minutes from the last one.
The rules:
- blinds: down when the room air is above 23 °C and the sun on the window above the threshold of its facade;
- windows by day: open when the room air is above 23 °C, the outdoor air at least 1 K cooler and at least 12 °C; at night after a warm day; air flow of EN 16798-7 at
  the temperature difference. Every 10 minutes the flow is reduced so that the room stays above the heating setpoint plus 2 K (over a band of 0.5 K);
- cooled run: windows open only when the outdoor air is 2 K below the cooling limit and dry enough, and shut for the rest of the hour when the room still needs cooling.
SLIP=win|night|blind|gain: the slips of ../../robustness (windows opened half as much, no night ventilation, blinds forgotten every second day, 30 % more
internal heat). CONTROL=imposed runs the app's hourly operation instead (as step 2), to check this script against ../cooling/ep_cool.py.
Usage: python3 ep_control.py   (NP=2 parallel runs, MODES=heat,cool, ONLY=text in the case name)"""
import json, os, shutil, sys
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'lib')); sys.path.insert(0, os.path.join(HERE, '..', 'room-types'))
from paths import WORK, WX
from ep_run import idf
R = os.path.join(WORK, os.environ.get('STUDY', 'near_optimal')); HOW = os.environ.get('CONTROL', 'hour'); SLIP = os.environ.get('SLIP', '')  # win, night, blind, gain: the room used differently (../../robustness)
CASES = json.load(open(f'{R}/cases.json'))


def run(a):
    c, mode = a; name = f"{c['id']}_{mode}_{HOW}" + (f'_{SLIP}' if SLIP else ''); d = f"{R}/runs/{name}"; res = f"{d}/res.json"
    if os.path.exists(res): return True
    from pyenergyplus.api import EnergyPlusAPI
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d); js = json.load(open(f"{R}/js/{c['id']}.json"))[mode]; k = json.load(open(f"{R}/ctl/{c['id']}.json")); bits = dict(c['winBits']); cool = mode == 'cool'
    if SLIP == 'win': k['kDay'] *= 0.5; k['kNight'] *= 0.5
    if SLIP == 'night': k['kNight'] = k['nightFix'] = 0
    if SLIP == 'blind': k['sunA'], k['sunB'] = ([0 if (i // 24) % 2 else v for i, v in enumerate(x)] if x else x for x in (k['sunA'], k['sunB']))
    if SLIP == 'gain': js['q'] = [1.3 * q for q in js['q']]
    bA, bB = ([1 if x & bits.get(w, 0) else 0 for x in js['mask']] for w in ('win_A', 'win_B')); lim = js.get('lim', [99] * 8760)
    with open(f"{d}/sched.csv", "w") as f: f.writelines(f"{x},{q},{p},{r},{l}\n" for x, q, p, r, l in zip(js['ach'], js['q'], bA, bB, lim))
    txt = idf(c, True, d, cool=cool).replace("Output:Variable,Ideal,Zone Ideal Loads Zone Sensible Heating Energy,Hourly;", "Output:Variable,Ideal,Zone Ideal Loads Zone Sensible Heating Rate,Timestep;\nOutput:Variable,Z1,Zone Mean Air Temperature,Timestep;").replace("Output:Variable,Ideal,Zone Ideal Loads Zone Sensible Cooling Energy,Hourly;", "Output:Variable,Ideal,Zone Ideal Loads Zone Sensible Cooling Rate,Timestep;")
    open(f"{d}/in.idf", "w").write(txt)
    api = EnergyPlusAPI(); x = api.exchange; st = api.state_manager.new_state(); api.runtime.set_console_output_status(st, False); h = {}
    A = c['dims'][0] * c['dims'][1]; top, heat, cl, ach, down = [[0.0] * 8760 for _ in range(5)]
    m = dict(hour=None, ta=20.0, to=20.0, sa=0.0, so=0.0, n=0, last=-99.0, cur=-99.0, was=0, want=0.0, shut=False, dA=0, dB=0, qc=0.0, lt=20.0)

    def start(s):  # before the heat balance of each 10-minute step
        if not x.api_data_fully_ready(s): return
        if not h:
            for n in ('ach', 'bA', 'bB'): h[n] = x.get_actuator_handle(s, 'Schedule:File', 'Schedule Value', f'S_{n}')
            h['ta'] = x.get_variable_handle(s, 'Zone Mean Air Temperature', 'Z1'); h['to'] = x.get_variable_handle(s, 'Zone Operative Temperature', 'Z1')
            h['qh'] = x.get_variable_handle(s, 'Zone Ideal Loads Zone Sensible Heating Rate', 'Ideal'); h['qc'] = x.get_variable_handle(s, 'Zone Ideal Loads Zone Sensible Cooling Rate', 'Ideal') if cool else 0
            if min(h.values()) < 0: raise RuntimeError(f'handle missing: {h}')
        i = min(8759, (x.day_of_year(s) - 1) * 24 + x.hour(s)); new = i != m['hour']
        if new:
            if m['n']: m['ta'], m['to'] = m['sa'] / m['n'], m['so'] / m['n']
            if m['hour'] is not None:  # warm day before the night: highest hourly operative temperature of the last period of presence
                p = k['pres'][m['hour']]
                if p: m['cur'] = m['to'] if not m['was'] else max(m['cur'], m['to'])
                elif m['was']: m['last'] = m['cur']
                m['was'] = p
            m.update(hour=i, sa=0.0, so=0.0, n=0, shut=False)
        if HOW == 'imposed': return
        if new or HOW == 'step':
            t = m['ta'] if HOW == 'hour' else m['lt']; te, base = k['te'][i], k['base'][i]; dT = t - te; w = base; warm = t > k['hold']
            m['dA'], m['dB'] = int(warm and k['sunA'][i]), int(bool(warm and k['sunB'] and k['sunB'][i])); dry = lambda a: not cool or a >= k['dry'][i]
            if k['pres'][i]:
                if k['kDay'] and t > k['dayT'] and dT >= k['dayM'] and te >= k['dayOut'] and (not cool or not k['occ'][i] or te <= k['lim'][i] - 2):
                    a = k['kDay'] * dT ** 0.5; w = max(base, a) if dry(a) else base
            elif (k['kNight'] or k['nightFix']) and m['last'] > k['arm'] and t > k['tHeat'] and dT >= k['nightM']:
                a = k['nightFix'] or k['kNight'] * dT ** 0.5; w = max(base, a) if dry(a) else base
            m['want'] = w
        base = k['base'][i]
        if cool and k['occ'][i] and m['want'] > base and m['qc'] > 1 and not new: m['shut'] = True
        f = 0 if m['shut'] else min(1, max(0, (m['lto'] - k['floor']) / 0.5)) if 'lto' in m else 1
        v = base + (m['want'] - base) * f; m['v'] = v
        x.set_actuator_value(s, h['ach'], v); x.set_actuator_value(s, h['bA'], m['dA'])
        if h['bB'] >= 0: x.set_actuator_value(s, h['bB'], m['dB'])

    def end(s):  # after each 10-minute step
        if not h or x.warmup_flag(s) and m['hour'] is None: return
        ta, to = x.get_variable_value(s, h['ta']), x.get_variable_value(s, h['to']); m['lt'], m['lto'] = ta, to; m['sa'] += ta; m['so'] += to; m['n'] += 1
        if x.warmup_flag(s): return
        i = m['hour']; top[i] += to / 6; ach[i] += (m.get('v', js['ach'][i])) / 6; down[i] = m['dA'] + 2 * m['dB']

    def sysend(s):  # system steps, shorter than 10 minutes where EnergyPlus needs them
        if not h or m['hour'] is None: return
        qh = x.get_variable_value(s, h['qh']); m['qc'] = x.get_variable_value(s, h['qc']) if cool else 0
        if not x.warmup_flag(s): dt = x.system_time_step(s); heat[m['hour']] += qh * dt; cl[m['hour']] += m['qc'] * dt

    for n in (('Zone Mean Air Temperature', 'Z1'), ('Zone Operative Temperature', 'Z1'), ('Zone Ideal Loads Zone Sensible Heating Rate', 'Ideal'), ('Zone Ideal Loads Zone Sensible Cooling Rate', 'Ideal')): x.request_variable(st, *n)
    api.runtime.callback_begin_zone_timestep_before_init_heat_balance(st, start); api.runtime.callback_end_zone_timestep_after_zone_reporting(st, end); api.runtime.callback_end_system_timestep_after_hvac_reporting(st, sysend)
    r = api.runtime.run_energyplus(st, ['-w', os.path.join(WX, f"app_{c['wx']}.epw"), '-d', d, f'{d}/in.idf'])
    if r or not all(top): return print('FAILED', name, r, open(f'{d}/eplusout.err').read()[-1500:], flush=True)
    out = dict(top=[round(t, 2) for t in top], qh=sum(heat) / 1000 / A, ach=[round(v, 2) for v in ach], down=down)
    if cool: out['cool'] = [round(q / A, 3) for q in cl]
    json.dump(out, open(res, 'w'))
    for f in os.listdir(d):
        if f != 'res.json': os.remove(os.path.join(d, f))
    return True


if __name__ == '__main__':
    jobs = [(c, m) for c in CASES if os.environ.get('ONLY', '') in c['id'] for m in os.environ.get('MODES', 'heat,cool').split(',')]
    with Pool(int(os.environ.get('NP', 2)), maxtasksperchild=1) as p: ok = list(p.imap_unordered(run, jobs))
    print(HOW, len(jobs), 'runs,', sum(1 for o in ok if not o), 'failed')
