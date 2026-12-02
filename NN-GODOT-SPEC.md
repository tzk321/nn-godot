# 网上南宁 · Godot 垂直切片 任务书（给 pi）

## 0 背景

nanningol.com 是个 Three.js + WebGPU 的南宁市 3D 城市游戏。整站已经 100% 镜像到手机容器的
`/root/nn/site/`（4625 个文件 / 157MB，sha256 校验过，事实来源，别改）。

做过一个 WebView 套壳 APK，真机上「组装城市」卡死：19.6 万栋建筑在单线程 JS 里建几何体，
手机扛不住；而且 Redmi K70 的 WebView 没有 WebGPU。

**结论：改用 Godot 重写，先做 spawn 附近约 1km² 的垂直切片。** 你现在干的就是这件。

目标机：Redmi K70 / 天玑 8300 / Mali-G615，要求真机 60fps。

## 1 交付物

项目目录：`/home/sbtzk/shit-projects/nn-godot/`

1. `tools/convert.py` —— Python 转换器：city JSON + 高程图 → Godot 资源。可重跑、参数化（切片范围）。
2. `scenes/slice.tscn` —— 可运行的切片场景。
3. 第一人称或第三人称可走动的玩家，方向光 + 天空 + 雾，接近原站白天城市感（灰白偏冷，不是夜景）。
4. `export_presets.cfg` + 可安装 APK，放 `out/`。
5. `README.md` 写清楚怎么改切片范围、怎么重新导出。

## 2 数据（已解码，不用再逆向 JS）

数据已放在 `data/city/`，全部来自 `/root/nn/site/city/` 的原样拷贝。

### 2.1 `index.json`

```
tileSize = 1000（米）
origin   = lon 108.385, lat 22.81135
extent   = minX -16931.11  minZ -12094.86  maxX 13852.73  maxZ 12395.43
spawn    = [-3806.9, 355.5]   ← 这是 (x, z) 米，不是经纬度
tiles    = [[ix, iz, 建筑数, 道路数], ...] 共 806 个
```

切片范围：spawn 在 tile **(-4, 0)**。建议加载 3×3 共 9 个 tile：ix -5..-3，iz -1..1，
合计 **4200 栋建筑**、587KB JSON。这就是「1km² 垂直切片」的外沿。
要扩范围只改参数，别改代码结构。

### 2.2 `tiles/<ix>_<iz>.json`

**所有坐标单位是分米（0.1 米）**，世界坐标：

```
world_x = ix * 1000 + x / 10
world_z = iz * 1000 + z / 10
```

建筑顶点会溢出 tile 边界（负坐标、>10000 都正常）。

| 键 | 内容 |
|---|---|
| `b` | 建筑数组，每行见下 |
| `r` | 道路数组，每行见下 |
| `w` | 水面：`[[x,z,x,z,...], ...]` 环（分米） |
| `a` | 区域：`[[kind, ?, [ring...]], ...]`，kind 是分区类型，可视化可先忽略 |
| `t` | 树/植被点，三元组 `[x,z,size_dm,...]`（第三个值约 80~120，语义未完全确认，按树高处理即可） |
| `l` | 路灯/杆件点，成对 `[x,z,...]` |
| `g` | 16 个 0/1 的 LOD 网格标志，忽略 |
| `jc/jp/jm/sg` | 小区围合/门朝向等细节，v1 忽略 |
| `bf/bv/gr/vd/s` | 高架、桥、绿地补丁，v1 忽略 |

**`b` 建筑行**：

```
[material, height_dm, flags, reserved, x0, z0, x1, z1, x2, z2, ...]
```

- `material` 0..7 外立面材质：
  0 masonry（默认砌块粉刷）、1 plaster（粉刷）、2 brick-red（红砖）、3 brick-grey（青砖）、
  4 tile（面砖）、5 rubble（毛石）、6 stone（石材）、7 concrete（清水混凝土）
  自己配一组对应的基色（红砖偏红褐、青砖灰、石材浅灰、混凝土中灰），不用还原原站贴图。
- `height_dm / 10` = 建筑高度（米）。中位数约 19m，最高约 216m（有超高层）。
- `flags` bit1 起有含义（骑楼/坡屋顶之类），v1 按平面屋顶处理即可。
- 顶点是**闭合环**（最后一个点常和第一个点重合，也有 2 个点的退化行）。
  先剔除：点数 < 3、面积 < 5 m²、height ≤ 0 的行。原站也这么滤。
- 高度是**真实 3D-GloBFP 数据**，不是随机数。

**`r` 道路行**：

```
[code, width_dm, flags, x, z, y, x, z, y, ...]
```

- `width_dm / 10` = 路宽（米），中线点三元组（y 是路面高程，分米，通常 0，地形再抬）。
- `flags & 2` = 单行道。
- `code` 2..7 是道路等级（主干/次干/支路/人行道之类的近似，按宽度分档配色就行）。

### 2.3 `terrain.json` + `terrain.png`

```
version 2, cell 20（米）, minX -16931.11, minZ -12094.86, nx 1541, nz 1226
encoding "rg16-decimetres", datumMeters 103
source Mapzen/SRTM，已做过建筑地块和道路走廊的整平
pads = [{ring:[...], height, blend, group}]   人工平台（会展中心之类），小数
water = [{at:[x,z], height, group}]           水面高程点
```

`terrain.png`：1541×1226、8bit RGB，**R 通道 = 高 8 位，G 通道 = 低 8 位**，拼成 uint16 = 分米。
高度 = (R<<8 | G)/10 − datumMeters 左右对齐即可（用 spawn 附近对一下，误差 ±0.5m 内就算对）。
Pillow 直接解，不要用 Godot 的 Texture 去读原始通道（导入会转格式）。

切片内地形起伏不大但真实存在，别全铺平地——原站的城市感一半来自这个。

## 3 技术路线（建议，不强制，但得说清楚为什么）

- **建筑**：两侧立面 + 顶面手搓 ArrayMesh，按 250m 网格分块合并，顶点色 = 材质色。
  4200 栋 ≈ 几十个 chunk，draw call 可控，footprint 保真。
  `MultiMeshInstance3D` 只有在纯盒子糊远景时才用——那会丢楼型，近处别用。
- **地面**：20m 高程网格转 ArrayMesh（或 heightmap 支持的方案），顶点色 + 简单噪声纹理。
- **道路**：把 `r` 中线按宽度拉成条带，贴地（y = 地形 + 0.05）。
- **水**：`w` 环挤出成面，半透明蓝，别用高开销反射。
- **不要**上 SSAO/SSR/全局光照。方向光 + 环境光 + 淡雾 + 4x MSAA 顶天了。
- 手机 GPU 弱：控制 overdraw，少透明，少 shader 分支。

## 4 验收（自己跑给我看）

- `godot --headless --path . --import` 干净，无红字。
- 在 niri 桌面里真跑起来，截几张图（spawn 视角 / 俯视 / 街景）。
- 帧率：真机 60fps 是硬指标；桌面先用 niri 跑，给出场景复杂度（draw call、三角数）。
- 出 APK（debug 签名可以），`out/NanningSlice.apk`。
- 报告里写：建筑数、道路数、三角数、draw call、APK 大小。

## 5 环境

- Godot **4.7.2** 已装（`/usr/bin/godot`），导出模板在 `~/.local/share/godot/export_templates/4.7.2.stable`。
- Android SDK `~/Android/Sdk`，JDK 21 已装。
- 渲染在 niri 会话里（有 GPU），headless 只用来导资源。
- **别碰** `/home/sbtzk/shit-projects` 下的其他项目。

## 6 节奏

- 先给方案（1 页以内：坐标换算、场景结构、资源管线、性能预算），再动手。
- 每完成一个阶段输出一行 `[n/N] 阶段名`。
- 卡住了直接说卡在哪，别憋。
- 中文。
