// Time-of-day option: room options keep a valid choice, drop an invalid one, and each preset moves the sun as intended
// on every map while leaving the weather effects (laser, rain) untouched.
// Usage: npx tsx scripts/todcheck.ts
import { sanitizeOpts } from '../src/shared/room';
import { envForTime, TIMES_OF_DAY } from '../src/shared/daytime';
import { MAPS } from '../src/shared/maps';
let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.log('FAIL', m); } };
for (const t of TIMES_OF_DAY) ok(sanitizeOpts({ tod: t }).tod === t, `keeps ${t}`);
ok(sanitizeOpts({ tod: 'midnight' }).tod === 'map', 'invalid falls back to map');
ok(sanitizeOpts({}).tod === 'map', 'missing falls back to map');
for (const m of MAPS) {
  const e = m.env;
  ok(envForTime(e, 'map') === e && envForTime(e, undefined) === e, `${m.id}: map keeps the map's own sky`);
  const dawn = envForTime(e, 'dawn'), day = envForTime(e, 'day'), dusk = envForTime(e, 'dusk'), night = envForTime(e, 'night');
  ok(dawn.sunElevation < 10 && dusk.sunElevation < 10 && day.sunElevation > 45, `${m.id}: sun heights`);
  ok(Math.abs(dawn.sunAzimuth - dusk.sunAzimuth) > 150, `${m.id}: dawn and dusk on opposite sides`);
  ok(night.night === true && !dawn.night && !day.night && !dusk.night && !e.night, `${m.id}: only the night preset is night`);
  ok(night.sunElevation > 20, `${m.id}: the moon stands high enough to light the map`);
  for (const v of [dawn, day, dusk, night]) ok(v.laserWeather === e.laserWeather && v.rain === e.rain && v.cloudCover === e.cloudCover && v.weatherName === e.weatherName, `${m.id}: weather unchanged`);
  for (const v of [dawn, day, dusk, night]) ok(v.fogColor >= 0 && v.fogColor <= 0xffffff && v.exposure > 0.3 && v.exposure < 1.2, `${m.id}: colour and exposure in range`);
  console.log(`${m.id.padEnd(8)} map ${e.sunElevation}° az ${e.sunAzimuth} | dawn ${dawn.sunElevation}° az ${dawn.sunAzimuth} exp ${dawn.exposure.toFixed(2)} | day ${day.sunElevation}° exp ${day.exposure.toFixed(2)} | dusk ${dusk.sunElevation}° az ${dusk.sunAzimuth} exp ${dusk.exposure.toFixed(2)} | night moon ${night.sunElevation}° az ${night.sunAzimuth} fog #${night.fogColor.toString(16).padStart(6, '0')}`);
}
console.log(fail ? `${fail} FAIL` : 'time of day: options validated, presets move the sun, weather effects unchanged');
if (fail) process.exitCode = 1;
