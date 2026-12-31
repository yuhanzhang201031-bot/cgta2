// Node module hook for tools/import-legacy.ts: lets Node load the V165 TypeScript sources read-only.
// V165 imports siblings without an extension ('./world'); this resolves them to the .ts file.
import { register } from 'node:module';
register('./legacy-resolve.mjs', import.meta.url);
