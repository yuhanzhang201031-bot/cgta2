// 雷达屏的位置。这个文件归雷达界面那边（GPT）写，这里只留一个空壳，让 hud.ts 有东西可以调用。
// 约定：构造时把自己的元素放进 host；update 每帧调用一次，view 是 null 就藏起来；dispose 拆掉自己加的一切。
import type { RadarView } from '../shared/radarWire';

export class RadarScope {
  constructor(readonly host: HTMLElement) {}
  /** 每帧一次。view 每次快照换一个新对象（每秒 20 次），两次之间是同一个。touch：现在是不是触屏操作 */
  update(view: RadarView | null, dt: number, touch: boolean) { void view; void dt; void touch; }
  dispose() {}
}
