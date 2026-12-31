// Exterior data of the ten new jets (plain JS, same schema as the game's AirSpec plus a few extra fields).
export interface NewJetSpec { id: string; name: string; nameZh: string; L: number; real: { L: number; span: number; h: number }; [k: string]: any }
export const SPECS: NewJetSpec[];
