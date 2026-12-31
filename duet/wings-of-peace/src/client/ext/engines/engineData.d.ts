// Engine data for the 80 aircraft (50 + 30 Cold War types) (plain JS, see engineData.js).
export interface EngineRecord { id: string; cls: string; ab: number | null; dry: number; n?: number; [k: string]: any }
export const BY_ID: Record<string, EngineRecord>;
export const AIRCRAFT: EngineRecord[];
export const ENGINE_CLASSES: Record<string, any>;
