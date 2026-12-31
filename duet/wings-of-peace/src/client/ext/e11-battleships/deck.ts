import * as T from 'three';
import { palette, type Exterior } from './surface';

// A single tile pair shared by the whole fleet. The edge texels are a matched
// caulking line across U. Vertical strokes and all joints wrap through V.
let maps: { map: T.CanvasTexture; bumpMap: T.CanvasTexture } | undefined;
const decks = new Map<number, T.MeshStandardMaterial>();
function plankMaps() {
  const width = 768, height = 1024, plank = 32;
  const layer = () => {
    const sheet = document.createElement('canvas');
    sheet.width = width; sheet.height = height;
    return sheet.getContext('2d')!;
  };
  const wood = layer(), bump = layer();
  let seed = 711;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const repeat = (draw: (v: number) => void, start: number, length: number) => {
    draw(start);
    if (start + length >= height) draw(start - height);
    if (start < 0) draw(start + height);
  };
  bump.fillStyle = '#c4c4c4';
  bump.fillRect(0,0,width,height);
  for (let x = 0; x < width; x += plank) {
    const phase = Math.floor(rand() * 512);
    for (const y of [phase, phase + 512]) {
      const t = .85 + rand() * .21;
      const rgb = [183*t,155*t,117*t].map(Math.round);
      repeat(v => {
        wood.fillStyle = 'rgb(' + rgb.join(',') + ')';
        wood.fillRect(x,v,plank,512);
      }, y, 512);
    }
    // Thin, curving fibres with intermittent darker pores.
    for (let i = 0; i < 108; i++) {
      const u = x + 3 + rand() * (plank - 6);
      const start = rand() * height, length = 16 + rand() * 140;
      wood.strokeStyle = rand() < .65 ? 'rgba(76,42,20,.115)' : 'rgba(255,241,205,.21)';
      wood.lineWidth = .5 + rand() * 1.3;
      repeat(v => {
        wood.beginPath(); wood.moveTo(u,v);
        wood.bezierCurveTo(u+2,v+length*.27,u-1.5,v+length*.78,u,v+length);
        wood.stroke();
      },start,length);
    }
    for (const y of [phase, phase + 512]) repeat(start => {
      const v = start + 10;
      for (const g of [wood,bump]) {
        g.fillStyle = g === wood ? '#614934' : '#555555';
        g.fillRect(x,v,plank,1.7);
        g.fillStyle = g === wood ? '#846442' : '#858585';
        for (const u of [x+8,x+24]) for (const dv of [-6,7]) {
          g.beginPath(); g.arc(u,v+dv,1.9,0,Math.PI*2); g.fill();
        }
      }
    }, y-10, 22);
    for (const g of [wood,bump]) {
      g.fillStyle = g === wood ? '#493829' : '#393939';
      g.fillRect(x,0,1.75,height);
      g.fillStyle = g === wood ? 'rgba(248,225,182,.4)' : '#f1f1f1';
      g.fillRect(x+2,0,1.15,height);
    }
  }
  const tile = (g: CanvasRenderingContext2D) => {
    const tex = new T.CanvasTexture(g.canvas);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(1/(3.6*.03),1/(13*.03)); // kit.Part's existing local deck UV scale
    tex.anisotropy = 8;
    return tex;
  };
  const map = tile(wood);
  map.colorSpace = T.SRGBColorSpace;
  return { map, bumpMap: tile(bump) };
}

export function teak(c: Exterior, fallback: () => T.Material): T.Material {
  const scheme = palette(c);
  if (!scheme) return fallback();
  const key = scheme.teak;
  let m = decks.get(key);
  if (!m) {
    maps ??= plankMaps();
    m = new T.MeshStandardMaterial({ ...maps, color: key, roughness: .78, metalness: 0, bumpScale: .021 });
    m.name = 'E11 / teak';
    decks.set(key, m);
  }
  return m;
}
