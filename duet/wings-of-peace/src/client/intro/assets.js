// Vite / webpack 5 can fingerprint these URLs. The offline build inlines them.
const midURL = new URL('./assets/mid.jpg', import.meta.url).href;
const squareURL = new URL('./assets/square.jpg', import.meta.url).href;
export function posterURL(aspect) {
  if (aspect <= 1.12) return aspect < 0.655 ? tallURL : squareURL;
  return aspect < 1.53 ? midURL : wideURL;
}
export const wideURL = new URL('./assets/wide.jpg', import.meta.url).href;
export const tallURL = new URL('./assets/tall.jpg', import.meta.url).href;
export const modelURL = new URL('./assets/a5.bin', import.meta.url).href;
export const skyURL = new URL('./assets/cloud-sea.webp', import.meta.url).href;
export const labelURL = new URL('./assets/BarlowCondensed-SemiBold.ttf', import.meta.url).href;
export const numberURL = new URL('./assets/BarlowCondensed-BoldItalic.ttf', import.meta.url).href;
