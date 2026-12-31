// One press per action per frame, independent of how frequently the renderer runs.
// Existing match rules alone decide whether an action takes effect. No retries or
// actions stored across a frame, pause, vehicle change, focus loss or cancellation.
export type ButtonBit = 1 | 2;
export class ButtonEdges {
  private taps = new Map<number|string, ButtonBit>();
  down(source: number|string, bit: ButtonBit) { this.taps.set(source, bit); }
  cancel(source: number|string) { this.taps.delete(source); }
  clear() { this.taps.clear(); }
  read() {
    let bits = 0;
    if (this.taps.size) { for (const bit of this.taps.values()) bits |= bit; this.clear(); }
    return bits;
  }
}
export function freshButtons(previous: number, held: number, now: number) {
  return (held & ~previous) | (now & held);
}
export type Readout = 'none' | 'empty' | 'cool' | 'submitted';
export function readButtonState(slots: number[], count: number[] = [], cooldown: number[] = []) {
  let code: Readout = 'submitted', seconds = 0;
  if (!slots.length) code = 'none';
  else {
    const available = slots.filter(i => count[i] === undefined || count[i] > 0);
    if (!available.length) code = 'empty';
    else {
      seconds = Math.min(...available.map(i => cooldown[i] || 0));
      if (seconds > .05) code = 'cool';
    }
  }
  return { code, seconds };
}
