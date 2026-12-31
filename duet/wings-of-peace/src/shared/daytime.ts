// Time of day chosen when a room is created. 'map' keeps each map's own sky; the others move the sun and retint
// the haze for a dawn, midday or dusk look, or turn the map to a moonlit night. Visual only: weather effects on lasers
// and sensors stay the map's.
import type { Environment } from './world';
import type { TimeOfDay } from './protocol';

export const TIMES_OF_DAY: TimeOfDay[] = ['map', 'dawn', 'day', 'dusk', 'night'];

/** Night haze colour, and the exposure that keeps a moonlit scene readable (see SkySystem's night lighting). */
export const NIGHT_FOG = 0x1d2738, NIGHT_EXPOSURE = 1.0;

const mix = (a: number, b: number, k: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** The map's environment adjusted for the room's time of day. */
export function envForTime(env: Environment, tod?: TimeOfDay): Environment {
  switch (tod) {
    case 'dawn':
      // low sun in the east, cool pink mist lying over the ground
      return { ...env, sunElevation: 6, sunAzimuth: 95, turbidity: 4, rayleigh: 2.6, fogColor: mix(env.fogColor, 0xc6b9be, 0.6), fogDensity: env.fogDensity * 1.45, exposure: env.exposure * 1.25 };
    case 'day':
      // high sun, clearer air
      return { ...env, sunElevation: 62, sunAzimuth: 165, turbidity: Math.min(env.turbidity, 5), rayleigh: Math.min(env.rayleigh, 1.6), fogColor: mix(env.fogColor, 0xb8cfe2, 0.45), fogDensity: env.fogDensity * 0.85, exposure: env.exposure * 0.8 };
    case 'dusk':
      // low sun in the west through warm haze
      return { ...env, sunElevation: 5, sunAzimuth: 262, turbidity: 8, rayleigh: 2.3, fogColor: mix(env.fogColor, 0xd6a07c, 0.6), fogDensity: env.fogDensity * 1.2, exposure: env.exposure * 1.2 };
    case 'night':
      // a moon high in the south-west lights the map (its direction takes the sun's place); dark blue haze
      return { ...env, night: true, sunElevation: 38, sunAzimuth: 215, turbidity: 2, rayleigh: 1, fogColor: mix(env.fogColor, NIGHT_FOG, 0.88), fogDensity: env.fogDensity * 1.1, exposure: NIGHT_EXPOSURE };
    default:
      return env;
  }
}
