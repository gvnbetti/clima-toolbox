#!/usr/bin/env python3
"""Daily profile of the urban heat island: from the published hourly factors to one curve for any day length.

Koopmans et al. (2020, supplementary tables S.3 and S.4) give the share of the daily maximum heat island (Theeuwes et al.,
2017) for each hour UTC, for seven combinations of sunrise and sunset in the Netherlands, 1 April to 30 September. The
minimum falls 4 h after sunrise and the maximum 4 h after sunset.

If time is counted as the share of the way from minimum to maximum (rise) and from maximum to minimum (decay), the seven
columns fall on one curve. This script fits that curve at 11 points each and reports how closely it returns the tables.
The rise lasts as long as the day and the decay as long as the night, so the curve can be used at other latitudes and seasons.

The numbers below were read from the open package pet-adjusted 0.1.5 (I. Cardenas, University of Twente), which reproduces
the tables; they have not been compared with the supplement itself.

  python3 validation/urban-heat-island/profile.py      prints the curve used in macro/core.js (UHI_RISE, UHI_DECAY)
"""
import numpy as np

F = {  # sunrise/sunset, UTC: factor for hours 0 to 23
    (6, 17): [.748, .667, .602, .525, .449, .281, .127, .063, .019, -.015, -.020, 0, .030, .065, .117, .205, .335, .532, .747, .906, .975, 1, .931, .849],
    (5, 17): [.728, .640, .573, .490, .355, .150, .078, .025, -.013, -.020, -.001, .025, .056, .090, .165, .270, .413, .600, .803, .920, .978, 1, .925, .830],
    (5, 18): [.807, .704, .617, .533, .435, .227, .095, .032, -.009, -.020, -.003, .020, .048, .080, .136, .215, .325, .485, .662, .849, .932, .979, 1, .918],
    (5, 19): [.910, .780, .675, .590, .490, .320, .120, .040, -.005, -.020, -.004, .016, .042, .071, .111, .176, .270, .386, .546, .716, .877, .941, .981, 1],
    (4, 19): [.900, .757, .710, .543, .413, .150, .057, 0, -.020, -.005, .013, .037, .063, .090, .150, .222, .318, .450, .600, .762, .890, .950, .982, 1],
    (4, 20): [1, .888, .728, .609, .490, .256, .079, .007, -.020, -.006, .010, .033, .056, .082, .128, .184, .270, .366, .506, .651, .803, .901, .958, .983],
    (3, 20): [1, .866, .690, .560, .380, .107, .015, -.020, -.007, .007, .029, .050, .074, .108, .161, .228, .312, .424, .556, .695, .838, .911, .964, .984],
}
rise, decay = [], []
for (sr, ss), v in F.items():
    v = np.array(v, float)
    hi, lo = int(v.argmax()), int(v.argmin())
    up = (hi - lo) % 24
    print(f"sunrise {sr:2d}, sunset {ss:2d} UTC: minimum {lo - sr} h after sunrise, maximum {(hi - ss) % 24} h after sunset")
    for h in range(24):
        a, b = (h - lo) % 24, (h - hi) % 24
        if a <= up: rise.append((a / up, v[h]))
        if b <= 24 - up: decay.append((b / (24 - up), v[h]))


def fit(P):
    P = np.array(P)
    A = np.zeros((len(P), 11))
    for i, x in enumerate(P[:, 0]):
        j = min(9, int(x * 10 + 1e-9)); f = x * 10 - j
        A[i, j], A[i, j + 1] = 1 - f, f
    w = np.where((P[:, 0] == 0) | (P[:, 0] == 1), 50, 1.0)
    c = np.round(np.linalg.lstsq(A * w[:, None], P[:, 1] * w, rcond=None)[0], 2)
    e = A @ c - P[:, 1]
    return c, e


for name, P in (("UHI_RISE ", rise), ("UHI_DECAY", decay)):
    c, e = fit(P)
    print(name, c.tolist(), f"root mean square difference {np.sqrt((e**2).mean()):.3f}, largest {abs(e).max():.3f}, mean of curve {((c[1:]+c[:-1])/2).mean():.3f}")
