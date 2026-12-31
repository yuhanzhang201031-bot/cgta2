import { Color, MeshStandardMaterial } from 'three';
import type { DirectionalLight, HemisphereLight, Material, MeshBasicMaterial } from 'three';
import { envForTime } from '../../shared/daytime';
import { MAPS } from '../../shared/maps';
import type { Environment } from '../../shared/world';
import type { GlowSpec } from './glow';

// All colour swatches are sRGB. Three mixes them in linear space.
// Sun and sky retain their independent weather multipliers in SkySystem.
const periods = {
  dawn: {
    key: 0xffceb0, keyScale: 0.98, sky: 0xa4cafa, bounce: 0xb59eab, fill: 1.28,
    haze: 0xd5c5cd, density: 1.12, exposure: 1.02, reflection: 0.74,
  },
  day: {
    key: 0xfff5e5, keyScale: 1.06, sky: 0xb5d5fc, bounce: 0x958575, fill: 0.55,
    haze: 0xabcde5, density: 0.96, exposure: 0.96, reflection: 0.52,
  },
  dusk: {
    key: 0xffab71, keyScale: 1.08, sky: 0xa3bae8, bounce: 0xb89889, fill: 1.24,
    haze: 0xeca57f, density: 1.09, exposure: 0.98, reflection: 0.77,
  },
  night: {
    key: 0x98b9e9, keyScale: 0.91, sky: 0x617ca5, bounce: 0x465774, fill: 1.68,
    haze: 0x344d70, density: 1.14, exposure: 1.02, reflection: 1.32,
  },
};
type Period = keyof typeof periods;

const landscapes = {
  pacific: { air: 0xaacbd6, ground: 0xc6af86, exposure: 0.98, mist: 1.12, nightBounce: 0x53657b, lamp: 0xffb973 },
  desert:  { air: 0xe6c6a5, ground: 0xd8a77a, exposure: 0.94, mist: 0.94, nightBounce: 0x685e66, lamp: 0xffc88d },
  alpine:  { air: 0xb6cbea, ground: 0x98a6b3, exposure: 1.04, mist: 1.06, nightBounce: 0x74809b, lamp: 0xffb46c },
  metro:   { air: 0xb1bed3, ground: 0xa69896, exposure: 1.00, mist: 1.02, nightBounce: 0x9da6bf, lamp: 0xffd29c },
};
function landscape(id: string) {
  return Object.hasOwn(landscapes, id) ? landscapes[id as keyof typeof landscapes] : undefined;
}

// The renderer receives a resolved environment, without a map ID or clock.
// Compare the four original maps' presets at construction, never per frame.
// Leave map-default, custom and streamed environments on the original light.
const lightingKeys: (keyof Environment)[] = [
  'sunElevation', 'sunAzimuth', 'fogColor', 'fogDensity', 'exposure',
  'night', 'rayleigh', 'turbidity', 'rain', 'cloudCover',
];
function identify(env: Environment) {
  for (const map of MAPS) {
    const place = landscape(map.id);
    if (!place || map.env.weatherName !== env.weatherName) continue;
    for (const time of Object.keys(periods) as Period[]) {
      const preset = envForTime(map.env, time);
      if (lightingKeys.every(key => preset[key] === env[key])) return { place, time };
    }
  }
}

export function landscapeLight(env: Environment, low: boolean) {
  const match = identify(env);
  if (!match) return;
  const { place, time } = match;
  const light = periods[time];
  const night = time === 'night';
  const highSun = time === 'day';
  const haze = new Color(light.haze).lerp(new Color(night ? env.fogColor : place.air), night ? 0.22 : 0.29);
  const ground = new Color(light.bounce);
  ground.lerp(new Color(night ? place.nightBounce : place.ground), night ? 0.90 : 0.26);
  // Let glass catch the cool city sky without raising the night exposure.
  const cityNight = night && place === landscapes.metro;

  // Low has no shadow map. Allow more separation between the sunny and
  // shaded faces while preserving the same twilight palette and air colour.
  const environment: Environment = {
    ...env,
    fogColor: haze.getHex(),
    fogDensity: env.fogDensity * light.density * place.mist * (low ? 0.92 : 1),
    exposure: env.exposure * light.exposure * (night ? 1 : place.exposure),
  };
  return {
    environment,
    reflection: cityNight ? 4.8 : light.reflection * (low && highSun ? 0.92 : 1),
    illuminate(sun: DirectionalLight, hemi: HemisphereLight) {
      sun.color.setHex(light.key);
      sun.intensity *= light.keyScale;
      hemi.color.setHex(light.sky);
      hemi.groundColor.copy(ground);
      hemi.intensity = light.fill * (low && !night ? 0.91 : 1);
    },
  };
}

// Use just the existing, UV-matched emissive panes. Keep offices quieter
// than the warmer houses so a distant block retains its silhouette.
export function lightWindows(id: string, walls: Record<string, Material>) {
  if (!landscape(id)) return;
  const adjust = (name: string, tint: number, intensity: number) => {
    const wall = walls[name];
    if (!(wall instanceof MeshStandardMaterial) || !wall.emissiveMap) return;
    wall.emissive.setHex(tint);
    wall.emissiveIntensity = intensity;
  };
  adjust('office', 0xffefdb, 0.88);
  adjust('apartment', 0xffe4cc, 1.18);
  adjust('house', 0xffead2, 1.64);
  adjust('mud', 0xffead9, 1.70);
}

// Reuse the street batch and its existing gradients. Lamp variations are
// fixed in space, independent of lamp count, frame rate and detail level.
export function lightStreets(id: string, pools: MeshBasicMaterial, glows: GlowSpec[]) {
  const place = landscape(id);
  if (!place) return;
  pools.color.setHex(place.lamp);
  pools.opacity = id === 'metro' ? 0.40 : 0.48;
  const warm = new Color(place.lamp);
  const cool = new Color(0xffecd4);
  const colour = new Color();
  for (const point of glows) {
    const patch = Math.floor(point.x / 90) * 13 + Math.floor(point.z / 90) * 7;
    const variation = (Math.abs(patch) % 5) / 4;
    point.color = colour.copy(warm).lerp(cool, variation * 0.58).getHex();
    point.size = 2.45 + variation * 0.45;
    point.intensity = 0.85 + variation * 0.22;
  }
}
