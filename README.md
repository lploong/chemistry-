# 分子成键演示台 · Bond Atlas

一个可交互的三维化学课堂：把「原子如何成键」拆成可逐帧回放的过程，直观呈现 σ 键、定域 π 键与离域 π 键的形态与分布。

![tech](https://img.shields.io/badge/Next.js-16-black) ![react](https://img.shields.io/badge/React-19-149ECA) ![three](https://img.shields.io/badge/three.js-r188-000000) ![ts](https://img.shields.io/badge/TypeScript-5-3178C6)

## 功能

- **分子素材库**：内置 14 种单质与化合物（H₂、Cl₂、O₂、N₂、O₃、HCl、H₂O、NH₃、CH₄、CO₂、C₂H₄、C₂H₂、苯、1,3-丁二烯），支持搜索与按「单质 / 化合物」筛选。
- **素材导入**：粘贴一份 JSON（原子坐标 + 化学键 + 离域 π 体系）即可入库，自动校验并持久化到浏览器本地；支持把当前分子一键复制为 JSON 再复用。
- **三维结构**：three.js 渲染，原子为实体球 + 菲涅尔辉光，可拖拽旋转、滚轮缩放，一键切换正视 / 俯视 / 侧视，可开启自动旋转、原子标注与电子云。
- **键型演示**：
  - σ 共价键 —— 键轴方向「头碰头」重叠的圆柱形电子云
  - 定域 π 键 —— 键轴上下两侧「肩并肩」重叠的双瓣电子云（三键为两对互相垂直的双瓣）
  - 离域 π 键 —— 苯环为上下环面，共轭链为沿骨架的电子云带
  - 点击图例可聚焦某一类键（其余降透明而不隐藏），并同步显示该键型的形态说明
- **成键过程动画**：时间轴把过程拆为「原子靠近 → 轨道重叠 → σ 键形成 → π 键形成 → 分子形成」，可播放 / 暂停 / 重播、0.5×–2× 变速、拖动或点击步骤跳转；右侧能量曲线同步展示核间距与体系能量的变化。
- **键盘操作**：空格播放 / 暂停，`←` `→` 微调进度。

## 快速开始

```bash
pnpm install
pnpm dev        # 开发环境，默认 http://localhost:5000
pnpm build      # 构建生产版本
pnpm start      # 启动生产服务
```

## 在线访问（GitHub Pages）

**https://lploong.github.io/chemistry-/

重新发布：

```bash
pnpm deploy:pages   # 静态导出 → 推送到 gh-pages 分支
```

- 静态导出由环境变量 `GITHUB_PAGES=1` 触发（见 `next.config.ts`）：启用 `output: 'export'`、`basePath: '/chemistry-'` 与 `trailingSlash`；本地开发与沙箱预览不受影响。
- Pages 的发布源为 `gh-pages` 分支根目录，站点包含 `.nojekyll`，`_next/` 资源可正常访问。

## 项目结构

```
src/
├── app/
│   ├── layout.tsx            # 根布局（字体、metadata）
│   ├── page.tsx              # 首页，渲染 <Workbench />
│   └── globals.css           # 全局样式与设计 token（@theme）
├── components/
│   ├── Workbench.tsx         # 客户端总控：分子选择、进度循环、显示选项
│   ├── MoleculeCanvas.tsx    # three.js 场景的 React 包装
│   ├── MoleculeLibrary.tsx   # 左侧分子库
│   ├── InspectorPanel.tsx    # 右侧结构信息与键型图例
│   ├── FormationBar.tsx      # 底部成键时间轴
│   ├── EnergyCurve.tsx       # 能量–核间距曲线
│   └── ImportDialog.tsx      # 分子素材导入弹窗
└── lib/
    ├── molecules.ts          # 分子数据模型与内置素材
    ├── elements.ts           # 元素颜色 / 半径
    ├── formation.ts          # 成键阶段划分与进度映射（场景与 UI 共用）
    ├── scene.ts              # three.js 渲染引擎
    └── importMol.ts          # 分子 JSON 校验与标准化
```

## 分子素材 JSON 格式

```json
{
  "name": "甲醛",
  "formula": "CH₂O",
  "category": "compound",
  "atoms": [
    { "el": "C", "pos": [0, 0, 0] },
    { "el": "O", "pos": [1.21, 0, 0] }
  ],
  "bonds": [{ "a": 0, "b": 1, "pi": 1, "piNormals": [[0, 0, 1]] }]
}
```

- `atoms[].pos`：坐标（Å 量级），场景会自动去质心并自适应相机距离。
- `bonds[].pi`：定域 π 键数量（0 / 1 / 2）；`piNormals` 指定 π 电子云所在平面的法向，缺省时按分子平面自动推算。
- 可选 `delocalized`：`{ "atoms": [0,1,2], "kind": "ring" | "chain", "electrons": 6 }`，描述离域 π 体系。

## 设计说明

视觉方向见 [DESIGN.md](./DESIGN.md)：暗场显微意象——近黑底上只留下电子云的荧光，琥珀色 σ 键、玫瑰红定域 π 键、靛紫离域 π 键；标题用思源宋体，数据用等宽字体。
