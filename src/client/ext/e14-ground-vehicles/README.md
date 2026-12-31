# 和平之翼 · E14 湾岸车库

E14 只提供普通民用车辆的外观和独立预览。新增物件是五种静态摆件。海港轿车、列车头车和中间车沿用 v0 主体与配色。项目中其他车型未替换，原始游戏入口也未改。整个目录可以独立移除。若审核后应用过接入差异，请先反向撤回差异。

## 查看与复核

把源码 ZIP 按相对路径解压到 v0 副本。在有项目依赖的工作目录，把下列文件保留到独立的 Vite 预览根目录中即可。预览根目录只需能解析原项目的 three 依赖。

- src/client/ext/e14-ground-vehicles/ 整个新增目录
- src/client/street/ 下原版 art.ts、harborSedan.ts、railArt.ts 和 metroCommuter.ts。最后一项是原版 art.ts 的静态导入，预览不生成行人

在该隔离根目录运行本地 Vite，打开 `/src/client/ext/e14-ground-vehicles/studio.html`。例如在已安装依赖的项目根目录建立临时预览，命令仅启动这组画面文件。

```sh
demo=$(mktemp -d ./e14-preview.XXXXXXXX)
mkdir -p "$demo/src/client/street" "$demo/src/client/ext"
cp -R src/client/ext/e14-ground-vehicles "$demo/src/client/ext/"
for f in art harborSedan railArt metroCommuter
do
  cp "src/client/street/$f.ts" "$demo/src/client/street/"
done
node_modules/.bin/vite "$demo" --host 127.0.0.1 --port 5194 --strictPort
```

预览地址为 http://127.0.0.1:5194/src/client/ext/e14-ground-vehicles/studio.html 。附加 `?id=cab&view=back&level=1` 可直达头车的 v0 后侧视图。可选 view 为 front、side、back、top。鼠标拖拽或单指旋转，滚轮缩放，左右键切车。环视只转相机，默认静止。手机上可用底部按钮切换固定视角。

## 客户端接口

```ts
import { makeVehicleLOD, disposeVehicle } from './src/client/ext/e14-ground-vehicles/index';
const prop = makeVehicleLOD('parcel');
artScene.add(prop);
// 在独立展示结束并且没有共享这些材质或几何时调用
disposeVehicle(prop);
```

- 坐标遵循 v0 的局部美术单位，+Y 向上、+Z 为车头，轮胎或钢轮下缘为 y=0。原车身增补函数沿用原车身的局部高度，由外部车轮批次决定原有落地位置。所有标记、灯罩和反光仅为几何与颜色。
- 单档使用 `makeVehicle(id,level)`，纯几何与材质可分开调用 `geometry(id,level)`、`material(id)`。同款同档宜共享几何和材质。新车材质面向项目现有 Three.js WebGL，顶点 e14Finish 分别控制粗糙度与金属感。原车增补只保留 position、normal、color。
- 三档依次为 0、1、2。自动 LOD 使用近景包围球半径的 11 倍和 31 倍作为展示距离，回切滞后 10%。这是美术预览默认值。没有改变原街道的质量档位、车辆数量、物理或路线。
- `detailSedan(g)` 与 `detailCoach(g,cab)` 接收刚生成、未共享、尚未交付 Pool 的 v0 几何。合并成功后释放输入，返回一个非索引几何。不要对已被多处持有的几何调用。预览轿车统一配四只静态展示轮，未把它们叠加到游戏原有车轮上。

## 主合并方审核

`optional-street.diff` 是相对项目根目录的独立 unified diff。只建议让 art.ts 的高档海港轿车和 railArt.ts 的非低档两类客车使用增补件。低档与其他车系维持原状。原列车构造函数新增可选的第三参数，传 false 可取未增补车身，确保预览的原版切换在应用差异后仍然有效。五种新增静态物件由外部美术场景选用，本组没有改任何地图、停放点或交通逻辑。未应用差异时，直接解压不会改变游戏画面。

```sh
git apply --check src/client/ext/e14-ground-vehicles/optional-street.diff
```

验收数据见 ACCEPTANCE.md。许可和候选检索见 SOURCES.md。
