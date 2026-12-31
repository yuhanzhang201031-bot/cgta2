// Only the local, fictional Kestrel trainer can wear these. Do not change existing skin indices.
export const kestrelPaints=['k-yellowbird','k-tidal','k-starmail','k-ribbon','k-jubilee'] as const;
export type KestrelPaint=typeof kestrelPaints[number];
export const isKestrelPaint=(id:string):id is KestrelPaint=>(kestrelPaints as readonly string[]).includes(id);
