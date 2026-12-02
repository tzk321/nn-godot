# nn-godot · 网上南宁 Godot 垂直切片

把 `nanningol.com` 的 Three.js 城市游戏，改写成 Godot 版本，先做 spawn 附近约 1km² 的垂直切片，目标 Redmi K70 真机 60fps。

## 背景

原站整站已镜像（本仓库不含镜像），WebView 套壳在真机上组建城市时卡死：19.6 万栋建筑单线程建几何体，且 WebView 无 WebGPU。因此换 Godot 重写。

## 内容

- `NN-GODOT-SPEC.md` 任务书：交付物、性能目标、验收方式
- `main.js` / `lobby.js` 原站相关脚本，作为数据格式参考
- `nn-godot-data.tar.gz` 转换后的初始数据包
- `tools/` 转换与检查脚本

## 注意

- `site/`（整站镜像，243MB）与 `pack/` 未入库
- 主工程在另一台机器 `~/shit-projects/nn-godot/`，本仓库是切片任务相关的工具与数据

## License

MIT
