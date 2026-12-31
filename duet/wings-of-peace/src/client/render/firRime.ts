// Slot 1 is the fir needle quadrant of the grove atlas, on all three LODs.
// Tint the existing boughs, not the trunk or the whole elevation band. A
// coherent windward mask leaves dark breaks between pale highland crowns.
export const alpineFirRime = /* glsl */ `
  if (uv.x > .5 && uv.y > .5 && instanceMatrix[3].y > 400.) {
    float ridge = .65*grove+.35*(2.*localShade);
    float coat = smoothstep(500.,795.,instanceMatrix[3].y + 99.*ridge);
    float windward = smoothstep(-.75,.85,objectNormal.x*.54-objectNormal.z*.84);
    float bough = smoothstep(.54,.97,objectNormal.y);
    // Greener inner needles remain behind the pale windward branch tips.
    float tip = smoothstep(.56,.865,uv.y);
    float rime = coat*(.20+.80*tip)*(.36+.64*windward)*bough*.81;
    vColor.rgb = mix(vColor.rgb,vec3(.58,.67,.74),rime);
  }
`;
