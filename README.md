# HoloLab · 光学面包板与全息光刻仿真

[下载 v3 离线实验台](https://github.com/HaoYuanxinn/HoloLab/releases/download/v3/HoloLab.html) · [使用说明](HoloLab_v3/README.md) · [开发进度与版本记录](开发进度.md) · [待办事项](https://github.com/HaoYuanxinn/HoloLab/issues)

HoloLab 支持在虚拟面包板上摆放光学元件，按位置、角度和有效口径追踪光束。在全息光刻示例中，可以继续计算两臂干涉、曝光剂量、显影与刻蚀后的局部形貌。

**当前阶段为离线仿真原型。** 示例坐标和材料参数尚待实物标定。现有测试验证了数值计算与软件行为，实验室设备上的预测精度仍需独立实验评估。

## 快速上手

下载上方的单个 HTML 文件，用浏览器打开即可离线运行。已克隆仓库时，直接双击 `HoloLab_v3/HoloLab.html`。

1. 在默认光路中选中调节镜 M1，将方位角从 35° 改为 35.1°，按回车。
2. 打开“仿真分析 → 逐段追迹”，检查两臂相对样品中心的偏移。示例模型的参考剂量从约 15.40 降至 7.87 mJ/cm²，显影槽深从约 174.2 降至 83.3 nm。
3. 按 Ctrl+Z 撤销。也可以返回光学面包板，点击项目名，新建空白实验，自由搭建分光和探测光路。

## 目录与版本

团队成员请先阅读[协作指南](.github/CONTRIBUTING.md)。从最新的 `main` 创建任务分支，通过 [Pull Request](https://github.com/HaoYuanxinn/HoloLab/pulls) 复核和合并。合并后其他成员同步 `main` 即可取得更新。

| 目录 | 用途 |
| --- | --- |
| [HoloLab_v3](HoloLab_v3/) | 当前开发版本。包含面包板、三维预览、光场和工艺模型、测试及离线单页。 |
| [HoloLab_v2](HoloLab_v2/) | 固定光路参考模型、分文件源码和 NumPy 复核程序。 |
| [HoloLab_v1](HoloLab_v1/) | 原始独立 HTML。该文件与 v2 的离线单页字节相同。 |

`main` 用于日常维护。已有三个目录分别对应归档标签 `v1`、`v2`、`v3`。后续日常改动通过提交记录保留，在[开发进度](开发进度.md)中更新本次变化、当前能力、验证结果和下一步计划。重要实验能力通过验证后再打新标签并发布离线单页。

## 开发与验证

开发时可直接打开 `HoloLab_v3/index.html`。修改源码后在仓库根目录执行以下命令，重新构建单页并运行测试。需要 Node.js、Python 和 NumPy。

```sh
cd HoloLab_v3
python build.py
node bench-engine.test.js
node wave.test.js
node project.test.js
python verify.py
```

安装 Playwright 和 Chrome 后，运行 `node browser.test.js` 复核编辑、导入导出、离线入口与论文对照。可选的 Streamlit 界面和数值模型边界见[使用说明](HoloLab_v3/README.md)。

## 下一阶段

先测绘实验室光路并校准辐照度、相位和显影响应，再用未参与标定的 M1 角度与曝光时间检验预测。记录每个条件下的光斑偏移、条纹周期、辐照度和显影槽深误差。

商业计划书、实测原始数据、个人实验项目、凭据和本地依赖留在本机。提交前检查待提交文件，使用合成输入或经确认可共享的数据做回归测试。
