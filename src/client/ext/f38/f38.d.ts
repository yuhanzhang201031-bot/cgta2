/** Public declarations for the isolated f38.js classic script. */
interface F38MicaOptions {
  /** Artwork centre in current Canvas2D coordinates. */
  x?: number;
  y?: number;
  /** Length of the artwork's nominal short side in current coordinates. */
  size?: number;
  lod?: "near" | "far";
  /** Reduce core brightness and disable moving glints on the folds. */
  soft?: boolean;
  layers?: Partial<Record<"light" | "mist" | "dust" | "mica", boolean>>;
}
interface F38MicaRenderer {
  /** Adds one frame without clearing the canvas. Endpoints are transparent. */
  draw(context: CanvasRenderingContext2D, phase: number, options?: F38MicaOptions): void;
  dispose(): void;
}
declare const WingsF38Mica: {
  readonly id: "f38.mica-bloom";
  readonly detail: Readonly<Record<"near" | "far",
    Readonly<{ wisps: number; flecks: number; leaves: number; rays: number }>>>;
  create(options?: { textureRoot?: string }): Promise<F38MicaRenderer>;
};
