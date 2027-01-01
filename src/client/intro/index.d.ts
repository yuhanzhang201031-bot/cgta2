export interface IntroOptions<T> {
  lang?: 'zh-CN' | 'en' | 'ja';
  autoEnter?: boolean;
  load?(ctx: { signal: AbortSignal; report(fraction: number, label?: string): void }): Promise<T>;
  onEnter?(result: T): void;
  onError?(e: unknown): void;
  onFallback?(e: unknown): void;
}
export declare function mountIntro<T = void>(parent: HTMLElement, options?: IntroOptions<T>): { skip(): void; replay(): void; retry(): void; dispose(): void };
