/* Optional ES-module access. No Three.js is bundled. */
import * as moduleView from './fleet.js';
const art = Reflect.get(moduleView,'default') || globalThis.F25Art;
export const {catalog,geometry,paint,makeThree,disposeThree}=art;
