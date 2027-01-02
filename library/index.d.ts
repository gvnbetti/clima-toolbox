/** Hourly room model of EN ISO 52016-1. Temperatures in °C, heat in W, energy in kWh, U-values in W/(m²K), lengths in m. */
export type Hourly = ArrayLike<number>;
export interface State { /** air temperature of the hour before */ air: number; /** operative temperature of the hour before */ operative: number }
/** A number, 24 values (every day alike), 8,760 values, or a function of the hour of the year (0 to 8759). */
export type Schedule<T = number> = T | Hourly | ((hour: number, state: State, weather: Weather) => T);
export interface Weather {
  name?: string; lat: number; lon: number; /** hours from UTC */ tz: number;
  /** air temperature, °C */ t: Hourly; /** dew point, °C */ td?: Hourly; /** air pressure, Pa */ p: Hourly; /** horizontal infrared radiation from the sky, W/m² */ ir: Hourly;
  /** direct normal radiation, W/m² */ dni: Hourly; /** diffuse horizontal radiation, W/m² */ dhi: Hourly; /** wind speed at 10 m in open country, m/s */ ws: Hourly; /** ground reflectance, 0.2 */ albedo?: number;
}
/** thickness m, conductivity W/(mK), density kg/m³, specific heat J/(kgK); density 0: without mass */
export type Layer = [number, number, number, number];
export interface WindowGeometry { w: number; h: number; /** wall depth */ t: number; /** distance of the glass from the outer face */ glass: number; overhang?: { depth: number; ext: number }; fins?: { depth: number } }
export interface Opaque { id: string; kind: "opaque"; area: number; /** 0 roof or ceiling, 90 wall, 180 floor */ tilt: number; /** from north, clockwise */ azimuth: number; /** outside to inside */ layers: Layer[]; /** solar absorptance */ aSol?: number; /** surface roughness, 1.67 */ rough?: number; bc: "outdoor" | "outdoor_nosun" | "adiabatic" }
export interface Window { id: string; kind: "window"; area: number; tilt: number; azimuth: number; U: number; /** of the glazing */ g: number; /** opaque share of the opening */ frame?: number; height?: number; geo?: WindowGeometry | null }
export interface Zone { floorArea: number; volume: number; height?: number; elements: (Opaque | Window)[]; gains?: { /** radiant share of the gains */ radFrac: number } }
export interface EngineOptions {
  /** "calibrated" (default): with the six changes. "standard": EN ISO 52016-1 as written. */ method?: "calibrated" | "standard";
  /** surroundings, for the wind at the facade; default "suburbs" */ terrain?: "country" | "suburbs" | "city";
  /** ratio: g-value with the blind closed to that without (F_C); dR: added resistance, m²K/W; down: closed or not, or one bit per window */ blind?: { ratio: number; dR?: number; down?: Schedule<number | boolean> };
  /** single options of the engine, for tests */ engine?: Record<string, unknown>;
}
export interface SimulationOptions extends EngineOptions {
  /** lower limit held by ideal heating */ heating?: Schedule; /** upper limit held by ideal cooling */ cooling?: Schedule; /** temperature that is held; default "operative" */ control?: "operative" | "air";
  /** air changes per hour */ airChange?: Schedule; /** temperature of the supply air; default outdoor air */ supply?: Schedule<number | null>; /** internal gains, W/m² of floor */ gains?: Schedule;
}
export interface Result { operative: Float32Array; air: Float32Array; /** positive heating, negative cooling, W */ load: Float32Array; /** kWh a year */ heating: number; cooling: number; /** W */ peakHeating: number; peakCooling: number; floorArea: number }
export interface Trial { thAir: number; thOp: number; /** mean surface temperature */ mrt: number }
export interface Engine { trial(hour: number, p: { /** W/K */ hVe: number; /** °C */ thSup: number; /** W */ qInt: number; /** W, heating positive */ phiHC?: number; shadeMask?: number }): Trial; commit(r: Trial): void; windows(): { id: string; azimuth: number; bit: number }[] }
export interface Room { width?: number; depth?: number; height?: number; /** of the facade, from north, clockwise */ azimuth?: number; windowShare?: number; uWall?: number; uRoof?: number; uWindow?: number; g?: number; frame?: number; mass?: "light" | "medium" | "heavy" | "veryHeavy"; /** second facade, 90° clockwise */ corner?: boolean; /** under a roof; only with corner */ roof?: boolean; wallDepth?: number; glassSetback?: number; shading?: { overhang?: { depth: number; ext: number }; fins?: { depth: number } } | null; solarAbsorptance?: number }
export function readEpw(text: string): Weather;
export function room(r?: Room): Zone;
export function simulate(zone: Zone, weather: Weather, options?: SimulationOptions): Result;
export function createEngine(zone: Zone, weather: Weather, options?: EngineOptions): Engine;
export function degreeHours(series: Hourly, limit: Schedule, hours?: (hour: number) => boolean): number;
export const METHODS: Record<"calibrated" | "standard", Record<string, unknown>>;
