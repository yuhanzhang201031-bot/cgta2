import type { PerspectiveCamera, Scene } from 'three';

export type ChapterId = 'ash' | 'steppe' | 'chalk';
export type DetailLevel = 'high' | 'low';
export type View = 0 | 1 | 2;
/** Local metres, then yaw, pitch and vertical FOV in degrees. */
export type Pose = [x:number,y:number,z:number,yaw:number,pitch:number,fov:number];
export interface Chapter {
  title: string;
  subtitle: string;
  sky: string;
  views: [Pose,Pose,Pose];
}
export const chapters: Record<ChapterId, Chapter>;
export interface HistMap {
  scene: Scene;
  /** View 0 is wide, 1 close, 2 aerial. Set camera.aspect before calling. */
  applyView(camera: PerspectiveCamera, view?: View, yawOffset?: number, pitchOffset?: number, zoom?: number): void;
  /** Optional ocean material clock. No internal animation loop. */
  setTime(seconds: number): void;
  dispose(): void;
}
export function createHistMap(id: ChapterId, options?: {quality?: DetailLevel}): Promise<HistMap>;
