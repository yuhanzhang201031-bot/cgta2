/** Types for the standalone script. Load weather.js before using F37Weather. */
declare namespace F37Weather {
  type Mode = 'off' | 'cloud' | 'rain' | 'snow' | 'fog';
  type Pass = 'sky' | 'valley' | 'shore' | 'front';
  interface Options {
    seed?: number;
    mode?: Mode;
    distance?: number;
    intensity?: number;
    /** Top of the wet region, normalized. Defaults to 1 (no water impacts). */
    waterline?: number;
  }
  interface Snapshot {
    time: number;
    range: number;
    intensity: number;
    weights: number[];
    transitioning: boolean;
    flakes: number;
    impacts: number;
  }
  interface Art {
    target(mode: Mode, seconds?: number): void;
    advance(seconds: number): void;
    setDistance(value: number): void;
    setIntensity(value: number): void;
    setWaterline(value: number): void;
    setCrest(x: number,y: number): void;
    stats(): Snapshot;
    draw(ctx: CanvasRenderingContext2D, pass: Pass, width?: number, height?: number): void;
    dispose(): void;
  }
  const modes: readonly Mode[];
  const passes: readonly Pass[];
  function create(options?: Options): Art;
  function makeNoise(seed: number): (x: number, y: number) => number;
}
