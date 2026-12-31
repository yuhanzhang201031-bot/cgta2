// 雷达总开关：房间没有自己选（opts.radar）时用这里的。false 的房间完全走原来的锁定规则，快照里也没有雷达数据，屏幕上不出现雷达屏。
export const RADAR_ROOMS = {
  /** 离线（在自己电脑或手机里跑的房间） */
  local: true,
  /** 联机房间：先保持原样，以后要开改成 true，服务器和网页一起更新 */
  online: false,
};
