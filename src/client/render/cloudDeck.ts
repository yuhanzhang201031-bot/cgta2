import type {ShaderMaterial} from 'three';

// The dome is still camera-centred for atmosphere and stars. Only the
// distant cloud field has a location in the fictional map. Keep it above
// the highest of the existing independent cloud cards (about 4.5 km).
export const CLOUD_DECK_METRES=5780;
export const CLOUD_WIND=[13.8,5.0] as const;
export const CLOUD_PATH_FAR=109000;
export const CLOUD_PATH_NEAR=28600;
export const CLOUD_FADE_BELOW=920;
export const CLOUD_FADE_ZERO=180;

export function anchorCloudDeck(m:ShaderMaterial,low:boolean,daytime=true){
  const relief = daytime && !low;
  const g=CLOUD_DECK_METRES.toFixed(1), far=CLOUD_PATH_FAR.toFixed(1);
  const deck=`
    // Optical ray intersection with the high sheet. Camera direction by
    // itself used to pin the texture to a moving spectator.
    float cloudGap = ${g} - cameraPosition.y;
    float cloudPath = max(cloudGap,0.0) / max(direction.y,.024);
    vec2 cloudOrigin = cameraPosition.xz - time * vec2(${CLOUD_WIND[0]},${CLOUD_WIND[1].toFixed(1)});
    vec2 fixedCloudUV = (cloudOrigin + direction.xz * cloudPath) *
      (cloudScale / (${g} * mix(1.0,.1,cloudElevation)));
    fixedCloudUV += vec2(.00072,.00112);
    vec2 cloudCells = fixedCloudUV * 1000.0;
    // Evaluate derivatives before the per-ray branch. An unresolved
    // octave loses contrast, then is skipped; no new noise call needed.
    float cloudFootprint = max(length(dFdx(cloudCells)),length(dFdy(cloudCells)));
    float deckVisibility = (1.0 - smoothstep(${CLOUD_PATH_NEAR.toFixed(1)},${far},cloudPath)) *
       smoothstep(${CLOUD_FADE_ZERO.toFixed(1)},${CLOUD_FADE_BELOW.toFixed(1)},cloudGap);
  `;
  const live=`direction.y > .024 && cloudCoverage > 0.0 && deckVisibility > .001`;
  // A cheap signed daylight relief term for the broadest billows. Evaluate
  // its analytical slope from the same four lattice gradients as the first
  // noise octave, not from extra neighbouring samples. Thin rims, night and
  // low quality keep the old shading. The gradient is in cloud/world space
  // so rolling or panning the camera does not rotate the light on the bank.
  const broadFlank = `
    float broadCloudFlank = 0.0;
    float broadCloudNoise( vec2 p ) {
      vec2 i=floor(p), f=fract(p);
      vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);
      vec2 du=30.0*f*f*(f-1.0)*(f-1.0);
      vec2 ga=gradient(i), gb=gradient(i+vec2(1.,0.));
      vec2 gc=gradient(i+vec2(0.,1.)), gd=gradient(i+vec2(1.));
      float a=dot(ga,f), b=dot(gb,f-vec2(1.,0.));
      float c=dot(gc,f-vec2(0.,1.)), d=dot(gd,f-vec2(1.));
      float lo=mix(a,b,u.x), hi=mix(c,d,u.x);
      vec2 slope=mix(mix(ga,gb,u.x),mix(gc,gd,u.x),u.y)
        +du*vec2(mix(b-a,d-c,u.y),hi-lo);
      broadCloudFlank = clamp(-dot(slope,vSunDirection.xz)*1.25,-1.,1.);
      return mix(lo,hi,u.y)*1.6;
    }
  `;
  m.fragmentShader=m.fragmentShader
    .replace('float fbm( vec2 p, float drift )', 'float fbm( vec2 p, float drift, float footprint )')
    .replace('float fbm( vec2 p, float drift, float footprint )',
       (relief ? broadFlank : '')+'float fbm( vec2 p, float drift, float footprint )')
    .replace('result += amplitude * noise( p );', `
      float support = 1.0 - smoothstep(${low?'.28,.72':'.38,.88'},footprint);
      if (support <= .001) break;
      result += amplitude * ${relief ? '(i==0 ? broadCloudNoise(p) : noise(p))' : 'noise(p)'} * support;
      footprint *= 3.57;`)
    .replace('vec3 cloudColor = skyAmbient + sunColor * shade;',
      !relief ? 'vec3 cloudColor = skyAmbient + sunColor * shade;' : `
        // Weight only the opaque interiors; wisps and silver rims read separately.
        float core = (1.0-beer)*(1.0-beer);
        vec3 cloudColor = (skyAmbient + sunColor*shade) *
          (vec3(1.) + core*(.44*broadCloudFlank - vec3(.32,.27,.21)));
      `)
    .replace('vec3 direction = normalize( vWorldPosition - cameraPosition );',
       'vec3 direction = normalize( vWorldPosition - cameraPosition );'+deck)
    .replaceAll('direction.y > 0.0 && cloudCoverage > 0.0', live)
    .replace(/float elevation = mix\( 1\.0, 0\.1, cloudElevation \);\s*vec2 cloudUV = direction.xz \/ \( direction.y \* elevation \);\s*cloudUV \*= cloudScale;\s*cloudUV \+= time \* cloudSpeed;/,
      'vec2 cloudUV = fixedCloudUV;')
    .replace('fbm( cloudUV * 1000.0, evolve )','fbm( cloudCells, evolve, cloudFootprint )')
    .replace('cloudCoverage + ( region - 0.5 ) * 0.6',
      'cloudCoverage * mix(.78,.98,smoothstep(.48,.90,cloudCoverage)) + ( region - 0.5 ) * .6')
    .replace('float horizonFade = smoothstep( 0.0, 0.03 + 0.06 * cloudElevation, direction.y );',
      'float horizonFade = smoothstep( 0.0, 0.03 + 0.06 * cloudElevation, direction.y ) * deckVisibility;')
    .replace(/float el = mix\( 1\.0, 0\.1, cloudElevation \);\s*vec2 cuv = direction.xz \/ \( direction.y \* el \) \* cloudScale \+ time \* cloudSpeed;/,
      'vec2 cuv = fixedCloudUV;')
    .replace('fbm( cuv * 1000.0, time * cloudSpeed * 300.0 )','fbm( cloudCells, time * cloudSpeed * 300.0, cloudFootprint )')
    .replace('clamp( cloudCoverage + noise( cuv * 300.0 )',
      'clamp( cloudCoverage * .91 + noise( cuv * 300.0 )')
    .replace('cn ) * smoothstep( 0.0, 0.03 + 0.06 * cloudElevation, direction.y );',
      'cn ) * smoothstep( 0.0, 0.03 + 0.06 * cloudElevation, direction.y ) * deckVisibility;');
}
