// Alpine Coast, material only. The D5 stone scan packs fracture, float
// rock and turf in rgb. Reuse its mip chain and the original drainage mask.
export const alpineStrata = /* glsl */ `
  // Folded bedding crosses the fall line. Change strike over broad areas
  // and break the strata up where runoff cuts across the exposed face.
  vec2 b4Strike = pD5.xz + regionD5.rb * 156. + regional.gb * 19.;
  float b4Layer = altitude + dot(b4Strike, vec2(.26, -.19));
  vec2 b4Uv = vec2(dot(b4Strike, vec2(.68,.73)), b4Layer);
  vec3 b4Beds = texture2D(uAlpineStone, b4Uv / vec2(245., 48.)).rgb - .5;
#ifdef D5_COARSE
  vec3 b4Rills = vec3(crack, dust, turf);
#else
  vec2 b4Run = mat2(.83,.56,-.56,.83)*pD5.xz;
  b4Run += altitude*vec2(.18,.39) + 15.*regionD5.rb + 4.*regional.gb;
  vec3 b4Rills = texture2D(uAlpineStone, b4Run / vec2(46.,191.)).rgb - .5;
#endif
  float b4Gully = smoothstep(.18,.84,wash-.33*divide-.94*b4Rills.r+regional.g);
  float b4Edge = smoothstep(-.14,.18,b4Beds.r+.44*b4Rills.r+.40*regional.b);
  float b4Rib = smoothstep(-.36,.68,divide+.94*regional.r-.35*b4Gully);
  float b4Exposure = max(rock, smoothstep(.04,.32,1.-up) * smoothstep(63.,348.,altitude));
  float b4RockMix = clamp(.14+.32*b4Rib+.28*b4Edge+.19*shade-.29*b4Gully,0.,1.);
  vec3 b4Rock = mix(vec3(.034,.045,.060),vec3(.287,.242,.187),b4RockMix);
  b4Rock *= clamp(.93 + 1.09*crack + .73*b4Beds.r + .61*b4Rills.r,.33,1.72);
  float b4Fan = smoothstep(.19,.76,.53*b4Gully+.38*wash-.24*divide+.63*dust);
  b4Fan *= smoothstep(.43,.85,up);
  vec3 b4Talus = mix(vec3(.069,.065,.062),vec3(.294,.266,.222),
                     clamp(.44+1.25*dust+.46*b4Rills.g,0.,1.));
  b4Talus *= .96+.48*b4Beds.g;
  ground = mix(ground,b4Rock,.76*b4Exposure);
  ground = mix(ground,b4Talus,b4Fan*mix(.29,.88,b4Exposure));
  // Keep snow in the gullies and leave light-catching spurs bare.
  float b4Patch = .26*b4Gully-.22*b4Rib+.52*b4Rills.g-.41*b4Beds.r;
  snow = smoothstep(.38,.83,drift+b4Patch) *
         smoothstep(.43,.83,up+.16*b4Gully-.12*b4Rib-.21*crack) *
         smoothstep(516.,774.,altitude);
  powder *= clamp(.98-.18*b4Gully+.16*b4Rib+.26*b4Beds.b,.73,1.12);
`;

// D2 paints a hard edge late in the shader. Blend the exposed slope here,
// after all paving passes. The flat part and the road ribbon keep their art.
// The small painted zone is a bounding fade on this map's western slope.
export const alpineBank = /* glsl */ `
#ifdef USE_MAP
  vec2 b4Local = pD5.xz - vec2(-2890.,900.);
  float b4Rise = altitude - 72.;
  float b4Mask = (1.-smoothstep(103.,145.,abs(b4Local.x))) *
                 (1.-smoothstep(99.,143.,abs(b4Local.y)));
  float b4Height = b4Rise + .42*dust + .39*b4Beds.g;
  float b4Blend = b4Mask * smoothstep(.53,1.56,b4Height);
  float b4Span = b4Local.x - .39*b4Local.y;
  float b4Pixel = max(.012, max(fwidth(b4Span),fwidth(b4Rise)));

  // Loose shoulder outside the straight meadow section of the pass road.
  // The road mesh itself, its paint and the existing kerb are independent.
  vec2 b4Road = pD5.xz - vec2(350.,975.);
  float alongB4 = dot(b4Road,vec2(.992278,.124035));
  float acrossB4 = abs(dot(b4Road,vec2(-.124035,.992278)));
  float b4Zone = (1.-smoothstep(152.,192.,abs(alongB4))) *
                 smoothstep(5.44,6.56,acrossB4)*(1.-smoothstep(16.,30.,acrossB4));
  if (b4Zone > .001) {
    float grainB4 = dust*.88+.53*turf+.72*crack;
    float toe = acrossB4+grainB4*2.23+regional.b*5.;
    float channel = 1.-smoothstep(.28,1.65,abs(toe-9.85));
    vec3 verge = mix(b4Talus,grass,smoothstep(7.7,14.8,toe));
    verge *= clamp(.91+grainB4*.33-.27*channel,.49,1.29);
    diffuseColor.rgb = mix(diffuseColor.rgb,verge,b4Zone*.91);
  }
  if (b4Blend > .001) {
    float crags = smoothstep(.049,.32,1.-up+.17*regional.g+.08*crack);
    float scarp = smoothstep(2.,22.,b4Height+11.*b4Beds.g+8.*b4Rills.g);
    vec3 meadowB4 = mix(vec3(.038,.063,.038),vec3(.124,.144,.062),
                        clamp(.51+.42*turf+regional.g,0.,1.));
    vec3 hillside = mix(meadowB4,b4Rock,.12+.74*crags);
    float rubble = clamp(.90-.80*scarp+.17*b4Gully+.37*dust-.16*crags+1.13*regional.g,.04,1.);
    vec3 bank = mix(hillside,mix(b4Talus,vec3(.143,.123,.10),.29),rubble);
    bank = mix(bank,ground,smoothstep(29.,68.,b4Rise)*cover);
    // Painted dry masonry, interrupted and capped with weathered stone.
    // Filter the joint pattern out as its projected size falls below a pixel.
    float line = b4Rise+.071*crack+.033*sin(b4Span*.65);
    float course = floor(line/.69);
    float u = (b4Span + .73*mod(course,2.)+.094*dust+.16*sin(course*6.95)) / (1.58+.11*sin(course*2.32));
    float id = fract(sin(dot(vec2(floor(u),course),vec2(5.13,17.41)))*739.5);
    float joint = min(.69*(.5-abs(fract(line/.69)-.5)),1.58*(.5-abs(fract(u)-.5)));
    float resolve = 1.-smoothstep(.11,.73,b4Pixel);
    float mortar = (1.-smoothstep(.018,.049+.5*b4Pixel,joint))*resolve;
    float rim = smoothstep(4.05,4.19,line)*(1.-smoothstep(4.52,4.67,line));
    float facing = smoothstep(.96,1.58,b4Height)*(1.-smoothstep(4.58,4.86,b4Height));
    facing *= smoothstep(.003,.036,1.-up)*(1.-smoothstep(76.,100.,abs(b4Local.y)));
    vec3 masonry = mix(vec3(.059,.060,.054),vec3(.135,.121,.101),.5+(id-.5)*resolve);
    masonry *= clamp(.88+.49*dust+.34*crack-.72*mortar+1.06*rim,.21,1.75);
    bank = mix(bank,masonry,facing);
    bank *= 1.-.38*smoothstep(4.35,4.65,line)*(1.-smoothstep(4.7,5.36,line));
    bank *= .79+.21*smoothstep(.63,2.14,b4Height);
    diffuseColor.rgb = mix(diffuseColor.rgb, bank, b4Blend);
    roughnessFactor = mix(roughnessFactor,.94,b4Blend);
  }
#endif
`;

// Small surface-normal variation breaks the smooth lighting of the
// underlying triangles. Applied only after the original D1 bump pass.
export const alpineRockNormal = /* glsl */ `
#if defined(USE_MAP) && !defined(D5_COARSE)
  float b4HeightField = (.61*b4Beds.r+.49*b4Rills.r+.32*crack);
  vec3 b4Dx = -dFdx(vViewPosition);
  vec3 b4Dy = -dFdy(vViewPosition);
  vec3 b4A = cross(b4Dy,normal), b4B = cross(normal,b4Dx);
  float b4Det = dot(b4Dx,b4A);
  float b4Weight = mix(b4Exposure*cover*(1.-.91*snow),.43,b4Blend);
  float b4Scale = mix(.08,.92,smoothstep(23.,320.,camD))*(1.-smoothstep(1800.,4600.,camD));
  vec3 b4Slope = (dFdx(b4HeightField)*b4A+dFdy(b4HeightField)*b4B)
               * sign(b4Det)/max(abs(b4Det),.0000001);
  normal = normalize(normal-clamp(b4Slope*b4Scale,vec3(-.37),vec3(.37))*b4Weight);
#endif
`;
