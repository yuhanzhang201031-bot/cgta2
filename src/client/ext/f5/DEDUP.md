# F5 · v0 查重记录

唯一起点为用户指定的 Wings-of-Peace-Merged-Source.zip，版本 0。读取的是同一 Library ID、版本、文件长度和哈希全部相符的本机原包。以 ZIP 中央目录遍历文件名，并在内存按条目读取必要的美术登记信息，没有展开全站。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 指定文件 ID `file_00000000a7c09211ba12b1843fbc60a1`
- 长度 21,972,211 字节，974 文件、44 目录
- SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

范围覆盖 82 个相关文本条目。比对文件名、美术表 ID、展示名、别名和外形登记路径，处理全半角、大小写、连字符及空格。核对了 `asset-audit.json`、`licenses/OPEN-SOURCE-MODELS.json`、`src/client/` 的外观名录、`render/` 的外形及画廊记录、`ext/newjets/`、`ext/coldwar/`、`ext/airframe/` 及 `public/exhibits/` 的展品。压缩包内没有单列的 GLB、glTF、OBJ、FBX、Blend、DAE 或 STL 文件。没有运行原游戏或加载原版战斗场景。

| 请求与别名 | 相关 v0 证据 | 结论 |
|---|---|---|
| F-15J、F15J、F-15DJ、Eagle、イーグル、JASDF | `asset-audit.json` 2336–2338 为 f15ex。 `src/client/flightRoster.ts` 78–80 列 f15a/c/e。 `src/client/render/models_air.ts` 146、487、579–581 是 f15 系列和单座变体。 | 未见完整的 J 型外观。采用单独获许可的 J 型展示网格，不改写 f15c。 |
| F-2、F-2A/B、XF-2、FS-X、Mitsubishi、三菱、バイパー | `src/client/ext/newjets/profiles25.js` 17 为 mitsuf1，名称 Mitsubishi F-1。`src/client/render/models_air.ts` 105、576–578 对应 F-16 家族。`asset-audit.json` 2389–2391 是 f16c。 | 没有完整 F-2 记录。单座 A 型单独建形。YF-23、F9F-2、色值、脚本变量及嵌入图片编码中的短字符串已排除。 |
| F-4EJ、F4EJ、F-4EJ 改、EJ Kai、RF-4EJ、Phantom、ファントム | `asset-audit.json` 3130–3132、`src/client/render/models_air.ts` 356、`galleryCabinSpecs.ts` 161 为 f4e。独立展品 `public/exhibits/f4c.html` 标题为 F-4C。 | 未见 EJ 的完整外观，采用独立获许可的 EJ 展示网格。没有把 F-4C 或 f4e 再着色后计为新增。 |

本次不把同族条目当成对应变型。三者均未命中须跳过的完整外观。A/E 组候选没有作为底稿，也没有改写或重新交付。仅核查指定 v0 与已明确告知的排除范围，未对未合入的其他候选包作穷尽扫描。

