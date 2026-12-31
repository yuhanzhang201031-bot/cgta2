# MiG-21bis cockpit: source and editing tool

Licence of everything in this folder and of `src/client/render/fgCockpitData/`: GNU GPL version 3 (`licenses/GPL-3.0.txt`, also `upstream/COPYING.txt`).

- `upstream/`: the original files of FGUK's MiG-21bis for FlightGear 1.4.2, https://github.com/FGMEMBERS/MiG-21bis at commit e311484c897339337c464f9f0cacd458ade68962, unchanged: `Models/Cockpit.ac`, `Models/Panel.xml`, `Models/Instruments/`, the cockpit texture and the licence texts. Authors: Petar Jedvaj, David Culp, Raptor, Stuart Cassie, Gary Brown, Brendan Black, Tomaskom.
- `cockpit_edit.py`: turns the game's cockpit data into files you can edit and back again.
  - `python cockpit_edit.py unpack` writes `work/mig21.glb` (opens in Blender, one mesh per part), `work/mig21.meta.json` (instrument groups and needle movements) and `work/atlas.png` (all dial faces).
  - `python cockpit_edit.py pack` writes them back into the game.
  - `python cockpit_edit.py check` proves that nothing is lost on the way.

What was changed from upstream (2026): pilot figure, radar target overlays and conditional overlays removed; switches simplified; normals smoothed; dial faces redrawn in Russian and metric units with new needle scales; textures packed into one atlas; geometry moved to the game's seat frame and quantised; animations tied to the game's flight data.

The first conversion was done with two scripts, `fg_export.py` and `fg_faces.py`. They were not kept in this project's packages. Since 2026-12-27 the cockpit is maintained with the files above.

中文：这里是米格-21 座舱的上游原件和编辑工具。改模型用 `unpack` 导出，在 Blender 里改，再用 `pack` 写回。最早的两个转换脚本没有保留下来，现在以这里的文件为准。
