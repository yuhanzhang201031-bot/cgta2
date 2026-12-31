// Fixed simulation clock. The same values as V165 (40 Hz simulation, 20 Hz snapshots).
export const TICK_HZ = 40;
export const DT = 1 / TICK_HZ;
export const SNAP_EVERY = 2;
/** detection runs every DETECT_EVERY ticks (10 Hz) */
export const DETECT_EVERY = 4;
