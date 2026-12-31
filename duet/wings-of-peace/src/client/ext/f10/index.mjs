// Optional ES-module entry. The same source also works offline as a classic script.
import * as source from './sculptures.js'
const api = source.default || globalThis.WingsF10
export const {catalog, build, paint, makeThree} = api
export default api
