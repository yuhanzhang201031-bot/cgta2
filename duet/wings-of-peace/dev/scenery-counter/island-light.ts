// Both island routes share this presentation only. No weather value enters the flight solver.
export const CLOUD_RELIEF = `
   float l=field(lo),m=field(mi),q=field(hi*vec2(1.6,1.02));
   float low=smoothstep(.47,.70,l)*smoothstep(.33,.44,v.y)*(1.-smoothstep(.62,.78,v.y));
   float middle=smoothstep(.46,.71,m)*smoothstep(.45,.58,v.y);
   float high=smoothstep(.49,.73,q)*smoothstep(.55,.75,v.y);
   // A displaced single octave gives broad self-shading without another 4-octave field or texture.
   float lip=clamp(.48+2.2*(foglet(mi)-foglet(mi+vec2(.28,.17))),0.,1.);
   float pockets=smoothstep(.54,.77,m)*(.7+.3*(1.-lip));
   float facing=clamp(dot(arc,vec2(.91,-.414)),0.,1.);
   float glow=pow(facing,8.)*(1.-smoothstep(.37,.86,v.y));
   horizon=mix(horizon,vec3(.63,.49,.37),gold);
   top=mix(top,vec3(.16,.26,.40),gold);
   vec3 rgb=mix(horizon,top,h)+mix(vec3(.045,.049,.042),vec3(.22,.11,.029),gold)*glow;
   rgb=mix(rgb,mix(vec3(.77,.82,.89),vec3(.88,.76,.68),gold),high*.36);
   vec3 crown=mix(vec3(.92,.94,.92),vec3(1.,.83,.60),gold);
   vec3 belly=mix(vec3(.37,.46,.53),vec3(.39,.37,.41),gold);
   vec3 cloud=mix(belly,crown,clamp(.29+.64*lip+.29*(1.-pockets),0.,1.));
   rgb=mix(rgb,cloud,middle*.88);
   rgb=mix(rgb,mix(cloud,belly,.32*(1.-lip)),low*.84);
`;
export const WATER_LIGHT = `
   // Fresnel tint and broken silver/gold path. Fade short crests out before distant pixels alias.
   vec3 eye=normalize(cameraPosition-v);
   float grazing=1.-clamp(eye.y,0.,1.);
   float towards=max(0.,dot(-eye.xz,vec2(.91,-.414)));
   float reflected=grazing*grazing;
   float band=smoothstep(.82,.992,towards)*reflected;
   float glitter=smoothstep(.26,1.3,waveLight)*fade;
   c=mix(c,mix(vec3(.20,.34,.42),vec3(.33,.31,.31),gold),.38*reflected);
   c+=mix(vec3(.24,.30,.31),vec3(.78,.43,.16),gold)*band*(.14+.85*glitter);
`;
