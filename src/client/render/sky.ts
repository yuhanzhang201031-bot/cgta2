// Sky dome, sun light with a camera-following shadow box, image-based lighting and cloud layers.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Environment } from '../../shared/world';
import { RNG } from '../../shared/noise';
import { cloudTexture } from './textures';
import { Graphics } from '../settings';
import type { VisualWeather } from './weather';
import { WeatherRain } from './weatherRain';
import { anchorCloudDeck } from './cloudDeck';
import { landscapeLight } from './landscapeLight';

/**
 * Balance between sun and sky light. The baked sky (Preetham model) is far brighter and bluer than the sun light set
 * here, so with the sky at full strength it gave 70-85% of the light on level ground at midday (outdoors it is nearer
 * 15-30%): sand turned blue-grey or white, grass teal, shadows almost as bright as sunlit ground. The sky light is
 * now baked at reduced saturation and weaker, and the sun is stronger. Dev builds take ?envsat=&envk=&sunk= to tune.
 */
export const LIGHT = { envSat: 0.5, envK: 0.5, sunK: 1.8 };
if ((import.meta as any).env?.DEV && typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search);
  for (const [k, n] of [['envsat', 'envSat'], ['envk', 'envK'], ['sunk', 'sunK']] as const) if (q.has(k)) LIGHT[n] = Number(q.get(k));
}

/**
 * Moonlit night (the 'night' time of day). The sun's light becomes the moon's: a cool white light from the moon's
 * direction at a small fraction of the sun's strength, with a dim blue sky light. The sky is drawn as a dark blue dome
 * with stars, the moon's disc and the cloud layer lit faintly from the moon; it is baked into the environment map the
 * same way as the day sky. `light` is how bright unlit effects (smoke, spray, cloud billboards) are drawn, as a
 * fraction of their daytime colour. Dev builds take ?moonk=&nhemi=&nenv=&nlight= to tune.
 */
export const NIGHT = { moonK: 2.6, hemiK: 1.8, envK: 1, light: 0.15 };
if ((import.meta as any).env?.DEV && typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search);
  for (const [k, n] of [['moonk', 'moonK'], ['nhemi', 'hemiK'], ['nenv', 'envK'], ['nlight', 'light']] as const) if (q.has(k)) NIGHT[n] = Number(q.get(k));
}

/**
 * Night tone mapping (used as three's custom tone mapping while a night room is shown): the usual filmic curve, then
 * dim colours lose most of their saturation and shift toward blue, as colour vision fades in moonlight; bright lights
 * (fires, lit windows, lamps) keep their colour.
 */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  return mix( vec3( l ) * vec3( 0.78, 0.92, 1.3 ), c, mix( 0.3, 1.0, smoothstep( 0.06, 0.5, l ) ) );
}`);

/** Hash for the star field (sinless, so every GPU draws the same stars). */
const NIGHT_FNS = `
vec3 nightHash( vec3 p ) {
  p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
  p += dot( p, p.yxz + 33.33 );
  return fract( ( p.xxy + p.yxx ) * p.zyx );
}
`;
/**
 * The night sky in linear light, before tone mapping like the day sky: replaces the Preetham colour when uNight is set.
 * The moon is the shader's sun direction; its disc is drawn about three times its real size so it reads on screen.
 */
const NIGHT_SKY = `
  if ( uNight > 0.5 ) {
    float up = max( direction.y, 0.0 );
    vec3 night = mix( vec3( 0.0160, 0.0210, 0.0360 ), vec3( 0.0035, 0.0055, 0.0120 ), pow( up, 0.45 ) );
    float mc = max( cosTheta, 0.0 );
    night += vec3( 0.010, 0.012, 0.017 ) * pow( mc, 8.0 ) + vec3( 0.040, 0.044, 0.052 ) * pow( mc, 400.0 );
    // stars: one chance in a few hundred per cell of a grid through the sky dome, fading toward the horizon and the moon
    vec3 sp = direction * 260.0, cell = floor( sp ), h = nightHash( cell );
    if ( h.x > 0.9965 ) {
      vec3 c = cell + 0.25 + 0.5 * nightHash( cell + 17.0 );
      float b = 0.35 + 3.2 * pow( h.y, 5.0 );
      b *= 0.8 + 0.2 * sin( time * ( 1.5 + 3.0 * h.z ) + h.z * 40.0 );
      night += vec3( 0.85 + 0.15 * h.z, 0.9, 1.0 ) * b * smoothstep( 0.62, 0.0, length( sp - c ) ) * smoothstep( 0.02, 0.22, direction.y ) * ( 1.0 - smoothstep( 0.92, 0.995, mc ) );
    }
    // the moon: a disc with darker seas
    float disc = smoothstep( 0.999900, 0.999925, cosTheta ) * showSunDisc;
    if ( disc > 0.0 ) {
      vec3 t1 = normalize( cross( vSunDirection, vec3( 0.0, 1.0, 0.0 ) ) ), t2 = cross( t1, vSunDirection );
      vec2 q = vec2( dot( direction, t1 ), dot( direction, t2 ) ) / 0.0125;
      float seas = smoothstep( 0.45, 0.75, noise( q * 1.6 + 3.1 ) * 0.5 + 0.5 + noise( q * 4.0 ) * 0.12 );
      night = mix( night, vec3( 2.6, 2.6, 2.4 ) * ( 1.0 - 0.3 * seas ), disc );
    }
    // the cloud layer (the same mask as the day clouds), lit faintly, brighter near the moon; it hides the stars
    if ( direction.y > 0.0 && cloudCoverage > 0.0 ) {
      float el = mix( 1.0, 0.1, cloudElevation );
      vec2 cuv = direction.xz / ( direction.y * el ) * cloudScale + time * cloudSpeed;
      float cn = clamp( fbm( cuv * 1000.0, time * cloudSpeed * 300.0 ) * 0.7 + 0.5, 0.0, 1.0 );
      float th = 1.0 - clamp( cloudCoverage + noise( cuv * 300.0 ) * 0.37 * 0.6, 0.0, 1.0 );
      float cm = smoothstep( th, th + 0.3, cn ) * smoothstep( 0.0, 0.03 + 0.06 * cloudElevation, direction.y );
      vec3 cc = vec3( 0.0180, 0.0210, 0.0300 ) + vec3( 0.06, 0.062, 0.066 ) * pow( mc, 40.0 );
      night = mix( night, cc, cm * 0.92 );
    }
    texColor = night;
  }
`;

/** Add the night sky to a Sky material (inactive until its uNight uniform is set to 1). */
function addNightSky(m: THREE.ShaderMaterial) {
  (m.uniforms as any).uNight = { value: 0 };
  m.fragmentShader = m.fragmentShader
    // Break up the skydome's smooth white stripes by rotating the existing
    // four noise octaves over a wider range of scales. No extra samples.
    .replace('p = p * 2.0 + drift;', 'p = mat2( 3.05, 1.85, -1.85, 3.05 ) * p + drift;')
    .replace('amplitude *= 0.5;', 'amplitude *= 0.56;')
    .replace('uniform float time;', 'uniform float time;\nuniform float uNight;' + NIGHT_FNS)
    .replace('gl_FragColor = vec4( texColor, 1.0 );', NIGHT_SKY + '\n\t\t\tgl_FragColor = vec4( texColor, 1.0 );');
}

export class SkySystem {
  sky: Sky;
  sun = new THREE.DirectionalLight(0xffffff, 3);
  hemi: THREE.HemisphereLight;
  sunDir = new THREE.Vector3();
  clouds: THREE.InstancedMesh | null = null;
  cloudData: { x: number; y: number; z: number; width: number; height: number; roll: THREE.Quaternion; speed: number }[] = [];
  envRT: THREE.WebGLRenderTarget | null = null;
  horizon = new THREE.Color();
  zenith = new THREE.Color();
  shadowBox = 260;
  /** How bright unlit effects are drawn, as a fraction of their daytime colour (1 by day, lower at night). */
  lightLevel = 1;
  private t = 0;
  private skyWeather?:VisualWeather;
  private visualRain?:WeatherRain;
  private baseSunIntensity=0;
  private baseHemiIntensity=0;
  private readonly fogTint=new THREE.Color();
  private readonly fogDisplay=new THREE.Color();
  private readonly stormSky=new THREE.Color(0x7a8897);
  private readonly cloudShade=new THREE.Color();

  constructor(public scene: THREE.Scene, public renderer: THREE.WebGLRenderer, public env: Environment, public gfx: Graphics) {
    const light = landscapeLight(env, gfx.effects === 'low');
    if (light) this.env = env = light.environment;
    const sky = new Sky();
    sky.scale.setScalar(400000);
    const u = sky.material.uniforms;
    u.turbidity.value = env.turbidity;
    u.rayleigh.value = env.rayleigh;
    u.mieCoefficient.value = 0.005;
    u.mieDirectionalG.value = 0.8;
    if (u.cloudCoverage) { u.cloudCoverage.value = env.cloudCover * 0.8; u.cloudDensity.value = 0.45; u.cloudScale.value = 0.00025; u.cloudSpeed.value = 0.00003; }
    const phi = THREE.MathUtils.degToRad(90 - env.sunElevation), theta = THREE.MathUtils.degToRad(env.sunAzimuth);
    this.sunDir.setFromSphericalCoords(1, phi, theta);
    u.sunPosition.value.copy(this.sunDir);
    // The ground and sea fade to the fog colour in the distance while the sky's horizon was a much whiter haze, so
    // the edge of the world showed as a hard line, most of all over the sea seen from the air. The lowest few degrees
    // of the sky (and everything below the horizon) now fade to the same fog colour, less so toward a low sun so
    // dawn and dusk keep their glow.
    u.uHorizon = { value: new THREE.Vector3() };
    u.uStorm = { value: 0 };
    addNightSky(sky.material);
    anchorCloudDeck(sky.material,gfx.effects==='low',!env.night);
    (u as any).uNight.value = env.night ? 1 : 0;
    // Retain the low sun's warm colour in a bright sky. Compress only
    // atmospheric light near the sun, before the disc and cloud compositing;
    // never change scene exposure, the night sky or the lighting bake.
    if (!env.night) {
      sky.material.fragmentShader = sky.material.fragmentShader.replace('vec3 texColor = ( Lin + L0 )', `
        float lowSun = 1.0 - smoothstep( 0.11, 0.50, vSunDirection.y );
        float excess = max( 0.0, 0.04 * max( Lin.r, max( Lin.g, Lin.b ) ) - 1.15 );
        float glare = smoothstep( 0.50, 0.995, cosTheta ) * mix( 0.092, 0.41, lowSun );
        float halo = 1.0 + 1600.0 * max( 0.0, 1.0 - cosTheta );
        Lin *= halo / ( halo + excess * glare * ( halo - 0.42 ) );
        #ifndef COAST_SKY
          // Keep some headroom for sunlit edges above a bright lower sky.
          vec3 clearAir = mix(vec3(.23, .37, .53), vec3(.73, .49, .51), lowSun);
          Lin *= mix(clearAir, vec3(1.), uStorm);
        #endif
        vec3 texColor = ( Lin + L0 )`)
        // The night selector is fixed for the life of the dome.
        .replace('uniform float uNight;', 'const float uNight = 0.0;')
        .replace('vec2 cloudCells = fixedCloudUV * 1000.0;', `
          vec2 cloudCells = fixedCloudUV * 1000.0;
          #ifndef COAST_SKY
            // Scale before the existing derivative filter and octave cutoff.
            cloudCells *= 2.18;
          #endif`)
        .replace('float zenithAngle =', `
          #ifndef COAST_SKY
            // Evaluate derivatives before returning the fog colour directly.
            float skyPixel = max(length(dFdx(direction)), length(dFdy(direction)));
            if (direction.y <= 0.0) {
              gl_FragColor = vec4(uHorizon, 1.);
              return;
            }
          #endif
          float zenithAngle =`)
        .replace('cloudColor += sunColor', `
        #ifndef COAST_SKY
          // A cool base, warm shoulder and shaded side. Use the slope
          // already computed by the first octave at medium/high quality.
          float flank = ${gfx.effects === 'low' ? '0.0' : 'broadCloudFlank'};
          float shadow = smoothstep(.09, .46, depth) * (.82 - .18 * flank);
          vec3 bounce = mix(vec3(.23, .33, .49), vec3(.18, .15, .24), lowSun);
          vec3 direct = mix(vec3(1., .96, .88), vec3(1., .40, .14), lowSun);
          vec3 daylight = bounce + direct * (.64 + .36 * flank) * (1.0 - shadow) * 2.2;
          cloudColor = mix(cloudColor, daylight, .97 * (1.0 - uStorm));
        #endif
        cloudColor += sunColor`);
    }
    sky.material.fragmentShader = sky.material.fragmentShader
      // Carry the dome's existing density into the display pass; this gives
      // storm banks a shadowed underside without a second noise evaluation.
      .replace('uniform float time;', 'uniform float time;\nuniform vec3 uHorizon;\nuniform float uStorm;\nfloat bankDepth = 0.0;')
      .replace('float beer = exp(', 'bankDepth = depth * deckVisibility;\nfloat beer = exp(')
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
  {
    if ( uStorm > 0.0 ) {
      float lift = smoothstep( 0.0, 0.46, direction.y );
      float mass = smoothstep( 0.0, 0.82, bankDepth );
      float spill = max( dot( direction, vSunDirection ), 0.0 );
      vec3 grey = mix( uHorizon, vec3( 0.19, 0.235, 0.31 ), ( 0.23 + 0.77 * mass ) * lift );
      grey += vec3( 0.13, 0.115, 0.1 ) * spill * spill * ( 1.0 - mass );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, grey, uStorm );
    }
    #ifdef COAST_SKY
      // Meet fog exactly on the horizon. Spread the bright atmospheric
      // shoulder over a wider angle with a shorter path around the sun.
      float elevation = max(0.0, direction.y);
      float forwardGlow = pow(max(0.0, cosTheta), 8.0);
      float air = elevation * (4.65 + 2.1 * forwardGlow);
      float lift = 1.0 - 1.0 / (1.0 + air * (1.0 + 0.21 * air));
      lift = mix(lift, 1.0, smoothstep(0.26, 0.68, elevation));
      lift = mix(lift, 1.0, smoothstep(0.99986, 0.99996, cosTheta));
      vec3 horizonTint = linearToOutputTexel(sRGBTransferEOTF(vec4(uHorizon, 1.0))).rgb;
      gl_FragColor.rgb = mix(horizonTint, gl_FragColor.rgb, lift);

      // Only a cloud mask is kept from the panorama. Shade it with the
      // current weather and time of day, without a second sun or horizon.
      float layer = smoothstep(0.018, 0.15, elevation) * (1.0 - smoothstep(0.45, 0.68, elevation));
      layer *= 1.0 - smoothstep(1800.0, 4800.0, cameraPosition.y);
      float lod = log2(max(1.0, length(fwidth(direction)) * uCoastScale));
      if (layer > 0.0 && cloudCoverage > 0.0) {
        vec2 bankUV = vec2(uv.x + time * 0.000043 + uCoastTurn, 2.21875 - 4.5 * uv.y);
        float bank = textureLod(uCoastCloud, bankUV, lod).r;
        float cover = smoothstep(0.0, 0.49, cloudCoverage);
        float coverage = smoothstep(0.16 - 0.11 * cover, 1.0, bank);
        float glow = (1.0 - smoothstep(0.08, 0.42, vSunDirection.y)) * (1.0 - uStorm);
        vec3 shade = mix(vec3(0.73, 0.78, 0.84), uHorizon, 0.32);
        vec3 lit = mix(vec3(1.0, 0.994, 0.974), vec3(1.0, 0.76, 0.55), glow);
        vec3 tint = mix(shade, lit, smoothstep(0.26, 0.94, bank));
        tint = mix(tint, tint * vec3(0.48, 0.54, 0.61), uStorm);
        tint = mix(tint, uHorizon * (0.70 + bank * 0.56), uNight);
        tint = linearToOutputTexel(sRGBTransferEOTF(vec4(tint, 1.0))).rgb;
        float opacity = layer * coverage * (0.14 + 0.56 * cover) * (1.0 - 0.45 * forwardGlow);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, tint, opacity);
      }
    #elif ${env.night ? 0 : 1} // daylight on the ordinary dome
      // Match the current fog exactly at and below the horizon. Keep
      // the solar disc visible while blending the broader aureole.
      float y = direction.y;
      float forwardGlow = pow(max(0.0, cosTheta), 6.0);
      float lift = smoothstep(0.0, .29 - .11 * forwardGlow, y);
      float disc = smoothstep(.99980, .99996, cosTheta) * smoothstep(0., .02, y);
      lift = mix(lift, 1.0, disc);
      gl_FragColor.rgb = mix(uHorizon, gl_FragColor.rgb, lift);

      // A wind-relative, cylindrical band of distant cumulus. Using the
      // ray's xz components avoids a seam at the azimuth wrap.
      float band = smoothstep(.028, .109, y) * (1.0 - smoothstep(.21, .32, y));
      band *= smoothstep(0.0, .56, cloudCoverage) * (1.0 - smoothstep(1800., 4600., cameraPosition.y));
      band *= (1.0 - uStorm) * (1.0 - disc);
      if (band > .001) {
        vec2 p = (cloudOrigin + direction.xz * 36800.) * .00021;
        float form = noise(p);
        vec2 q = p * 3.35 - direction.xz * (31. * y + .31 * form);
        float billow = noise(q);
        float edge = noise(q * 3.33 + .42 * billow) * (1.0 - smoothstep(.004, .009, skyPixel));
        float curl = ${gfx.effects === 'low' ? '0.0' : 'noise(q * 9.1 + .45 * edge) * (1.0 - smoothstep(.0014, .0034, skyPixel))'};
        float crest = .127 + .159 * form + .058 * billow + .022 * edge + .009 * curl;
        float mass = smoothstep(-.013, .027, crest - y);
        float lit = smoothstep(.073, .173, y + billow * .041 + edge * .024 + curl * .012);
        lit = lit * (1.0 - .40 * smoothstep(.01, .135, crest - y)) + .26 * (1.0 - mass);
        float sunset = 1.0 - smoothstep(.12, .44, vSunDirection.y);
        vec3 base = mix(vec3(.54, .65, .75), vec3(.55, .43, .51), sunset);
        vec3 top = mix(vec3(1., 1., .98), vec3(1., .73, .49), sunset);
        vec3 tint = mix(base, top, min(1.0, lit));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, tint, band * mass * .83 * (1.0 - .72 * forwardGlow));
      }
    #else
    float hb = 1.0 - smoothstep( 0.0, 0.09, direction.y );
    hb *= 1.0 - 0.75 * pow( max( dot( direction, vSunDirection ), 0.0 ), 6.0 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, uHorizon, hb );
    #endif
  }`);
    // Time of day is fixed until this SkySystem is rebuilt. The daytime
    // storm tint is always off at night. Make both facts visible to the
    // compiler so moonlit views need not evaluate a second layer of clouds
    // and the daytime atmosphere before replacing them. The weather, clock
    // and cloud material still use their live uniforms.
    if (env.night) {
      sky.material.fragmentShader = sky.material.fragmentShader
        .replace('uniform float uNight;', 'const float uNight = 1.0;')
        .replace('uniform float uStorm;', 'const float uStorm = 0.0;');
    }
    sky.material.fragmentShader = `
      #ifdef COAST_SKY
        uniform sampler2D uCoastCloud;
        uniform float uCoastScale, uCoastTurn;
      #endif
    ` + sky.material.fragmentShader;
    this.sky = sky;
    scene.add(sky);

    // sun colour warms toward the horizon
    const e = env.sunElevation;
    const warm = new THREE.Color().setHSL(0.09, 0.9, 0.6), white = new THREE.Color(0xfff6ea);
    this.sun.color.copy(white).lerp(warm, THREE.MathUtils.clamp(1 - (e - 8) / 40, 0, 1) * 0.7);
    // Diffuse overcast keeps shadowed slopes readable without a brighter overall noon.
    const overcast = THREE.MathUtils.smoothstep(env.cloudCover, 0.35, 0.96);
    this.sun.intensity = (2.2 + Math.min(1.4, e / 30)) * LIGHT.sunK * (1 - overcast * 0.25);
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd2ee, 0x5a5444, 0.43 + overcast * 0.25);
    // dawn and dusk: the sky light takes the colour of the haze and the ground bounce warms (no effect above 12 degrees)
    const low = this.lowSun();
    this.hemi.color.lerp(new THREE.Color(env.fogColor), low * 0.6);
    this.hemi.groundColor.lerp(this.sun.color, low * 0.18);
    if (env.night) {
      // moonlight: cool and weak; the sky light a dim blue over a near-black ground bounce
      this.sun.color.set(0x9fb4e4);
      this.sun.intensity = NIGHT.moonK;
      this.hemi.color.set(0x34486e); this.hemi.groundColor.set(0x15171c); this.hemi.intensity = NIGHT.hemiK;
      this.lightLevel = NIGHT.light;
    }
    light?.illuminate(this.sun, this.hemi);
    scene.add(this.hemi);
    this.baseSunIntensity=this.sun.intensity;this.baseHemiIntensity=this.hemi.intensity;

    if (gfx.shadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(gfx.shadows, gfx.shadows);
      this.shadowBox = gfx.shadows >= 4096 ? 420 : gfx.shadows >= 2048 ? 300 : 220;
      const c = this.sun.shadow.camera;
      c.left = -this.shadowBox; c.right = this.shadowBox; c.top = this.shadowBox; c.bottom = -this.shadowBox;
      c.near = 10; c.far = 6000;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.6;
    }
    scene.fog = new THREE.FogExp2(env.fogColor, env.fogDensity * (11000 / Math.max(4000, gfx.viewDistance)) ** 0.5);
    // the fog colour as fog is applied on screen (after tone mapping, in display colours)
    const fc = new THREE.Color(env.fogColor).convertLinearToSRGB();
    (u as any).uHorizon.value.set(fc.r, fc.g, fc.b);
    this.buildEnvMap();
    if (light) scene.environmentIntensity *= light.reflection;
    this.buildClouds();
    if(this.clouds)this.cloudShade.copy((this.clouds.material as THREE.MeshBasicMaterial).color);
  }

  /** 0 with the sun above 12 degrees, rising to 1 at 4 degrees: how much dawn or dusk colouring to apply. */
  lowSun() { return THREE.MathUtils.clamp((12 - this.env.sunElevation) / 8, 0, 1); }

  /** Bake the sky into a prefiltered environment map for PBR reflections and ambient light. */
  buildEnvMap() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    const sc = new THREE.Scene();
    const sky2 = new Sky(); sky2.scale.setScalar(1000);
    addNightSky(sky2.material);
    // light from the sky is less saturated than the sky drawn on screen (see LIGHT)
    sky2.material.fragmentShader = sky2.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );',
      `gl_FragColor = vec4( mix( vec3( dot( texColor, vec3( 0.2126, 0.7152, 0.0722 ) ) ), texColor, ${LIGHT.envSat.toFixed(3)} ), 1.0 );`);
    for (const k of Object.keys(sky2.material.uniforms)) (sky2.material.uniforms as any)[k].value = (this.sky.material.uniforms as any)[k].value;
    if (sky2.material.uniforms.showSunDisc) sky2.material.uniforms.showSunDisc.value = 0;
    sc.add(sky2);
    this.envRT?.dispose();
    this.visualRain?.dispose();
    this.envRT = pm.fromScene(sc, 0.02);
    this.scene.environment = this.envRT.texture;
    (this.scene as any).environmentIntensity = LIGHT.envK * (this.env.night ? NIGHT.envK : 1);
    // approximate horizon/zenith colours for cheap water reflections and fog tint
    const low = this.lowSun();
    this.horizon.set(this.env.fogColor).lerp(new THREE.Color(0xc8d8ea), 0.3 * (1 - low)).lerp(this.sun.color, low * 0.25).multiplyScalar(1 - low * 0.15);
    this.zenith.set(0x3d6ea8).lerp(new THREE.Color(this.env.fogColor), 0.25).multiplyScalar(1 - low * 0.45);
    if (this.env.night) { this.horizon.set(this.env.fogColor).multiplyScalar(0.9); this.zenith.set(0x070b16); }
    pm.dispose();
    sky2.geometry.dispose(); sky2.material.dispose();
  }

  private coastTexture?: THREE.Texture;

  /** Opt in from the four small maps after the lighting bake. */
  enableCoast() {
    if (this.coastTexture) return;
    const low = this.gfx.effects === 'low';
    const url = low ? new URL('./coast/cloud-512.webp', import.meta.url).href
                    : new URL('./coast/cloud-1024.webp', import.meta.url).href;
    const clouds = this.coastTexture = new THREE.TextureLoader().load(url);
    clouds.wrapS = THREE.RepeatWrapping;
    clouds.name = 'Coast | distant cloud density';
    const mat = this.sky.material;
    mat.uniforms.uCoastCloud = { value: clouds };
    mat.uniforms.uCoastScale = { value: (low ? 512 : 1024) / (2 * Math.PI) };
    mat.uniforms.uCoastTurn = { value: this.env.sunAzimuth / 360 };
    mat.defines.COAST_SKY = 1;
    mat.needsUpdate = true;
  }

  buildClouds() {
    const count = Math.round(140 * THREE.MathUtils.clamp(this.env.cloudCover * this.gfx.clouds, 0, 1));
    if (count < 4) return;
    const mat = new THREE.MeshBasicMaterial({ map: cloudTexture().clone(), transparent: true, depthWrite: false, fog: true, opacity: 0.9, side: THREE.DoubleSide });
    // Each card is a flat plane: both faces in one pass avoid a redundant
    // instanced draw. Keep DoubleSide so planar reflections can still see it.
    mat.forceSinglePass = true;
    // Compensate the newly shaded atlas under the daylight tone mapper;
    // the moonlight override below is unchanged.
    mat.color.set(0xffffff).lerp(new THREE.Color(this.env.fogColor), 0.15).multiplyScalar(2.56);
    const bankCoverage = this.bankCoverage = { value: this.env.cloudCover };
    this.cloudMotionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
    const bankComfort = this.bankComfort = { value: this.cloudMotionQuery?.matches ? 1 : 0 };
    mat.onBeforeCompile = (sh) => {
      // Directional light is evaluated once per corner, not per fragment.
      // Keep the sun and weather live without per-frame material recompiles.
      const skyUniforms = this.sky.material.uniforms;
      sh.uniforms.bankSun = { value: this.sunDir };
      sh.uniforms.bankLow = { value: this.lowSun() };
      sh.uniforms.bankStorm = skyUniforms.uStorm;
      sh.uniforms.bankNight = skyUniforms.uNight;
      sh.uniforms.bankCoverage = bankCoverage;
      sh.uniforms.bankComfort = bankComfort;
      const header = 'varying float cloudVeil;\nvarying vec2 cloudRay;\n';
      sh.vertexShader = header + 'attribute vec3 cloudTile;\nattribute float cloudSaturation;\nuniform float bankCoverage, bankComfort;\nuniform vec3 bankSun;\n' + sh.vertexShader
        .replace('#include <uv_vertex>', `#include <uv_vertex>
        vec3 offset = ( modelMatrix * instanceMatrix[3] ).xyz - cameraPosition;
        float radial = length( offset );
        // Big close-up cards can fill the screen with empty texels. Trim
        // only the transparent top 16 and bottom 32 rows of a 256px tile,
        // leaving a filtering guard. Keep the full quad for distant mips.
        float span = projectionMatrix[1][1] * length( instanceMatrix[1].xyz ) / max( 1.0, radial );
        float trim = ( 0.03125 - 0.1875 * position.y ) * smoothstep( 0.22, 0.44, span );
        vMapUv.y += trim;
        vMapUv = cloudTile.xy + vMapUv * vec2(cloudTile.z, 0.5);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += trim;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
        float alignment = clamp( dot( offset, bankSun ) / max( 1.0, radial ), 0.0, 1.0 );
        cloudRay = vec2( radial, alignment * alignment * alignment * alignment );
        // Fade directional scattering before crossing the card. At its
        // centre the eye-to-sun angle would otherwise change instantly.
        float reach = 0.18 * length( instanceMatrix[0].xyz );
        cloudRay.y *= smoothstep( reach, 3.0 * reach, radial );
        // Ease out on the back half instead of popping at the near plane.
        float eyeDepth = -mvPosition.z;
        cloudVeil = smoothstep( -reach, reach, eyeDepth );
        // Open gaps between banks first; uniform opacity alone left a
        // thin copy of every overcast cloud hanging in clear weather.
        cloudVeil *= smoothstep( cloudSaturation - 0.11, cloudSaturation + 0.11, bankCoverage );
        // The slow and fast decks wrap at +/-15 km. Fade only each
        // outermost 300 m so a whole distant bank never teleports in view.
        cloudVeil *= 1.0 - smoothstep( 14700.0, 15000.0, abs( instanceMatrix[3].x ) );
        if ( abs( eyeDepth ) < reach ) {
          float entry = 1.0 - eyeDepth / reach;
          mvPosition.z -= 0.25 * reach * entry * entry;
          gl_Position = projectionMatrix * mvPosition;
        }
        // w+z is zero on the WebGL near plane, including oblique
        // reflections. Fade before raster clipping removes an entire card.
        // Reduced motion extends this last fade, not the whole weather layer.
        float clipGap = gl_Position.w + gl_Position.z;
        float fadeSpan = mix( 14.0, 0.80 * reach, bankComfort );
        cloudVeil *= smoothstep( 0.0, min( reach, fadeSpan ), clipGap );`);
      sh.fragmentShader = header + 'uniform float bankLow, bankStorm, bankNight;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.a *= cloudVeil;
        float fringe = 1.0 - sampledDiffuseColor.a;
        float scattering = ( 1.0 - bankNight ) * ( 1.0 - bankStorm );
        vec3 tint = mix( vec3( 1.0, 0.99, 0.97 ), vec3( 1.0, 0.49, 0.23 ), bankLow );
        diffuseColor.rgb += tint * scattering * cloudRay.y * ( 0.23 + 0.36 * bankLow + 2.1 * fringe );`)
        .replace('#include <fog_fragment>', `#ifdef USE_FOG
  {
    float fd = cloudRay.x * 0.58;
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fd * fd );
    // Let the actual sky show through, not a flat fog-coloured silhouette.
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor * mix( 0.47, 0.16, bankNight ) );
    gl_FragColor.a *= 1.0 - fogFactor * mix( 0.80, 0.99, bankNight );
  }
#endif`);
    };
    mat.customProgramCacheKey = () => 'cloud-billboards-atlas-weather-gaps-near-veil';
    // low sun: clouds lit from the side in the sun's colour, a little dimmer
    const low = this.lowSun();
    mat.color.lerp(this.sun.color, low * 0.45).multiplyScalar((1 - low * 0.4) * (1 - low * 0.3));
    // night: dim grey-blue, lit by the moon
    if (this.env.night) mat.color.set(0x2a3448);
    const geo = new THREE.PlaneGeometry(1, 1);
    const tiles = new THREE.InstancedBufferAttribute(new Float32Array(count * 4 * 3), 3);
    geo.setAttribute('cloudTile', tiles);
    const saturation = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 1);
    geo.setAttribute('cloudSaturation', saturation);
    const im = new THREE.InstancedMesh(geo, mat, count * 4);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.renderOrder = 2;
    const r = new RNG(this.env.sunAzimuth * 13 + 7);
    const shade = new THREE.Color();
    const cool = new THREE.Color(0xbacbdd), lit = new THREE.Color(0xffffff);
    const axis = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < count; i++) {
      // One instanced draw: wide, thinner high bands above lower cumulus banks.
      const high = i % 4 === 0;
      // Stable across weather, quality and restarts; retain some high wisps
      // and scattered low banks in clear skies. No RNG calls or layout changes.
      const order = ((i * 73 + 13) % 137) / 136;
      const threshold = high ? 0.09 + order * 0.36 : 0.13 + order * 0.52;
      const cx = r.range(-14000, 14000), cz = r.range(-14000, 14000);
      const cy = high ? r.range(3200, 4400) : r.range(1450, 2200);
      const big = high ? r.range(820, 1440) : r.range(560, 1260);
      for (let k = 0; k < 4; k++) {
        const dx = r.range(-big * 0.58, big * 0.58) * (high ? 1.35 : .87);
        const dz = r.range(-big * 0.42, big * 0.42) * (high ? .84 : .74);
        const width = big * r.range(0.68, 1.10);
        const y = cy + (high ? r.range(-48, 45) : r.range(-120, 120)+(k-1.35)*big*.13);
        // The existing puff already shades its base; tint each puff by position
        // in the bank so overlapping puffs also read as one lit volume.
        const towardSun = (dx * this.sunDir.x + dz * this.sunDir.z) / big;
        const fill = THREE.MathUtils.clamp(0.62 + towardSun * 0.31 + (y - cy) * 0.00069, 0.31, 1);
        shade.copy(cool).lerp(lit, fill).multiplyScalar(high ? 0.87 : 1);
        im.setColorAt(this.cloudData.length, shade);
        saturation.setX(this.cloudData.length, threshold);
        // Reuse the same positions and random sequence; CanvasTexture flips Y.
        const tile = high ? 3 : (i + k * 2) % 3, mirror = (i + k) & 1;
        tiles.setXYZ(this.cloudData.length, ((tile & 1) + mirror) * .5, tile < 2 ? .5 : 0, mirror ? -.5 : .5);
        this.cloudData.push({
          x: cx + dx, y, z: cz + dz, width,
          height: width * (high ? r.range(0.19, 0.28) : r.range(0.49, 0.72)),
          roll: new THREE.Quaternion().setFromAxisAngle(axis, r.range(-0.10, 0.10)),
          speed: high ? 9 : 4,
        });
      }
    }
    im.count = this.cloudData.length;
    this.clouds = im;
    this.scene.add(im);
  }

  private bankCoverage?: { value: number };
  private bankComfort?: { value: number };
  private cloudMotionQuery?: MediaQueryList;

  setWeather(w:VisualWeather){
    if (this.bankCoverage) this.bankCoverage.value = w.cloud;
    this.skyWeather=w;
    const u=this.sky.material.uniforms;
    if(u.cloudCoverage){
      u.cloudCoverage.value=w.cloud*.86;
      u.cloudDensity.value=.43+w.rain*.22;
      u.cloudSpeed.value=.00003; // phase continuity while blurring between weather bands
    }
    this.fogTint.set(this.env.fogColor).lerp(this.stormSky,w.dim*(this.env.night?.22:.53));
    const fog=this.scene.fog as THREE.FogExp2|null;
    if(fog?.isFogExp2){
      fog.color.copy(this.fogTint);
      fog.density=this.env.fogDensity*(11000/Math.max(4000,this.gfx.viewDistance))**.5*w.fog;
    }
    const fc=this.fogDisplay.copy(this.fogTint).convertLinearToSRGB();
    u.uHorizon.value.set(fc.r,fc.g,fc.b);
    u.uStorm.value=this.env.night ? 0 : THREE.MathUtils.clamp(w.dim*1.58,0,1);
    this.sun.intensity=this.baseSunIntensity*(1-w.dim*.75);
    this.hemi.intensity=this.baseHemiIntensity*(1-w.dim*.19);
    if(!this.env.night){
      const low=this.lowSun();
      this.horizon.copy(this.fogTint).lerp(this.stormSky,Math.min(1,.19+w.dim*.64)).lerp(this.sun.color,low*.20).multiplyScalar(1-low*.12);
      this.zenith.set(0x3d6ea8).lerp(this.fogTint,.25+w.dim*.48).multiplyScalar(1-low*.45-w.dim*.21);
    }
    if(this.clouds){
      const m=this.clouds.material as THREE.MeshBasicMaterial;
      m.opacity=THREE.MathUtils.clamp(.5+w.cloud*.45,.45,.98);
      m.color.copy(this.cloudShade).multiplyScalar((1-w.dim*.47)*(1-u.uStorm.value*.49));
    }
    if(!this.visualRain&&w.rain>.12){
      const max=this.gfx.effects==='high'?184:this.gfx.effects==='medium'?112:57;
      this.visualRain=new WeatherRain(this.scene,max);
    }
  }

  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _p = new THREE.Vector3(); private _s = new THREE.Vector3(); private _roll = new THREE.Quaternion();

  // All cards share this frame; only their authored small tilts differ.
  // Copying the camera quaternion also copied its bank, making cloud bands
  // stand on end beside a level horizon as the cockpit rolled.
  private cloudRight?: THREE.Vector3;
  private crossingPole = false;
  private faceClouds(camera: THREE.Camera, dt: number) {
    camera.getWorldQuaternion(this._q);
    const back = this._p.set(0, 0, 1).applyQuaternion(this._q);
    const right = this.cloudRight ??= new THREE.Vector3();
    const horizontal = Math.hypot(back.x, back.z);
    // World up projected into the view plane is undefined at the zenith.
    // Carry the last basis through the pole, then ease back to level. This
    // avoids an instantaneous 180° texture flip even in an inverted loop.
    if (horizontal < .16) this.crossingPole = true;
    if (this.crossingPole) right.addScaledVector(back, -right.dot(back));
    if (!this.crossingPole || right.lengthSq() < .01) {
      if (horizontal > 1e-6) right.set(back.z, 0, -back.x).normalize();
      else right.set(1, 0, 0).addScaledVector(back, -back.x).normalize();
    } else {
      right.normalize();
      if (horizontal > .01) {
        const turn = Math.atan2(-right.y, right.x * back.z - right.z * back.x);
        const step = 9 * Math.min(.05, Math.max(0, dt)) * THREE.MathUtils.smoothstep(horizontal, .01, .16);
        right.applyAxisAngle(back, THREE.MathUtils.clamp(turn, -step, step));
        if (horizontal >= .16 && Math.abs(turn) <= step) this.crossingPole = false;
      }
    }
    this._q.setFromRotationMatrix(this._m.makeBasis(right, this._s.crossVectors(back, right), back));
  }

  update(dt: number, camera: THREE.Camera, focus: THREE.Vector3) {
    this.t += dt;
    const u = this.sky.material.uniforms;
    if (u.time) u.time.value = this.t;
    // keep the shadow box centred on what the player is looking at, snapped to texels to avoid shimmer
    if (this.sun.castShadow) {
      const size = this.shadowBox * 2 / this.sun.shadow.mapSize.x;
      const fx = Math.round(focus.x / size) * size, fz = Math.round(focus.z / size) * size;
      this.sun.target.position.set(fx, focus.y, fz);
      this.sun.position.set(fx + this.sunDir.x * 3000, focus.y + this.sunDir.y * 3000, fz + this.sunDir.z * 3000);
    } else {
      this.sun.position.copy(this.sunDir).multiplyScalar(3000).add(focus);
      this.sun.target.position.copy(focus);
    }
    this.sky.position.copy(camera.position);
    if(this.visualRain&&this.skyWeather)this.visualRain.update(dt,camera,this.skyWeather.rain,Math.max(0,this.skyWeather.chop-.64));
    if (this.clouds) {
      // camera-facing billboards that drift slowly with the wind
      if (this.bankComfort) {
        const goal = this.cloudMotionQuery?.matches ? 1 : 0;
        if (this.bankComfort.value !== goal) {
          const gain = 1 - Math.exp(-8 * Math.min(.1, Math.max(0,dt)));
          this.bankComfort.value += (goal - this.bankComfort.value) * gain;
          if (Math.abs(goal-this.bankComfort.value)<1e-5) this.bankComfort.value=goal;
        }
      }
      this.faceClouds(camera, dt);
      const slow = (this.t * 4) % 30000, fast = (this.t * 9) % 30000;
      for (let i = 0; i < this.cloudData.length; i++) {
        const c = this.cloudData[i];
        let x = c.x + (c.speed === 4 ? slow : fast); if (x > 15000) x -= 30000;
        this._p.set(x, c.y, c.z);
        this._s.set(c.width, c.height, 1);
        this._m.compose(this._p, this._roll.copy(this._q).multiply(c.roll), this._s);
        this.clouds.setMatrixAt(i, this._m);
      }
      this.clouds.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    if (this.scene.environment === this.envRT?.texture) this.scene.environment = null;
    this.envRT?.dispose();
    this.envRT = null;
    this.visualRain?.dispose();
    this.sun.shadow.dispose();
    this.coastTexture?.dispose();
    this.sky.material.dispose();
    this.sky.geometry.dispose();
    this.scene.remove(this.sky, this.sun, this.sun.target, this.hemi);
    if (this.clouds) {
      this.scene.remove(this.clouds);
      // Only the cloud texture handle is local. Its atlas source is shared.
      (this.clouds.material as THREE.MeshBasicMaterial).map?.dispose();
      this.clouds.dispose();
      this.clouds.geometry.dispose();
      (this.clouds.material as THREE.Material).dispose();
      this.clouds = null;
      this.cloudData.length = 0;
    }
  }
}
