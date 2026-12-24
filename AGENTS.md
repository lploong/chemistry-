# 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
│   ├── build.sh            # 构建脚本
│   ├── dev.sh              # 开发环境启动脚本
│   ├── prepare.sh          # 预处理脚本
│   └── start.sh            # 生产环境启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   ├── components/ui/      # Shadcn UI 组件库
│   ├── hooks/              # 自定义 Hooks
│   ├── lib/                # 工具库
│   │   └── utils.ts        # 通用工具函数 (cn)
│   └── server.ts           # 自定义服务端入口
├── next.config.ts          # Next.js 配置
├── package.json            # 项目依赖管理
└── tsconfig.json           # TypeScript 配置
```

- 项目文件（如 app 目录、pages 目录、components 等）默认初始化到 `src/` 目录下。

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
**常用命令**：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 开发规范

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；优先复用当前作用域已声明的变量、函数、类型和导入，禁止引用未声明标识符或拼错变量名。
- 禁止隐式 `any` 和 `as any`；函数参数、返回值、解构项、事件对象、`catch` 错误在使用前应有明确类型或先完成类型收窄，并清理未使用的变量和导入。

### next.config 配置规范

- 配置的路径不要写死绝对路径，必须使用 path.resolve(__dirname, ...)、import.meta.dirname 或 process.cwd() 动态拼接。

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random() 等动态数据。**必须使用 'use client' 并配合 useEffect + useState 确保动态内容仅在客户端挂载后渲染**；同时严禁非法 HTML 嵌套（如 <p> 嵌套 <div>）。
2. **禁止使用 head 标签**，优先使用 metadata，详见文档：https://nextjs.org/docs/app/api-reference/functions/generate-metadata
   1. 三方 CSS、字体等资源可在 `globals.css` 中顶部通过 `@import` 引入或使用 next/font
   2. preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入
   3. json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld

## UI 设计与组件规范 (UI & Styling Standards)

- 模板默认预装核心组件库 `shadcn/ui`，位于`src/components/ui/`目录下
- Next.js 项目**必须默认**采用 shadcn/ui 组件、风格和规范，**除非用户指定用其他的组件和规范。**

## 分子成键演示台（本项目实现说明）

### 应用结构

- `src/app/page.tsx`：服务端页面，仅渲染 `<Workbench />`。
- `src/components/Workbench.tsx`：客户端总控。持有分子选择、成键进度、播放状态、显示选项、自定义分子（localStorage）等全部状态，并驱动 `requestAnimationFrame` 进度循环与键盘快捷键（空格播放/暂停、← → 微调进度）。
- `src/components/MoleculeCanvas.tsx`：`three.js` 场景的 React 包装，只负责把 props 同步到 `MoleculeScene`。
- `src/components/MoleculeLibrary.tsx` / `InspectorPanel.tsx` / `FormationBar.tsx` / `EnergyCurve.tsx` / `ImportDialog.tsx`：左侧分子库、右侧信息与键型图例、底部成键时间轴、能量曲线、JSON 导入弹窗。
- `src/lib/molecules.ts`：分子素材数据模型与 14 个内置分子（单质 / 化合物）。苯与 1,3-丁二烯的坐标由几何函数程序化生成。
- `src/lib/elements.ts`：元素颜色、显示半径、原子序数。
- `src/lib/formation.ts`：成键阶段划分（`buildStages`）、阶段时间线（`getTimeline`）、进度到核间距的映射（`distanceFactor`）。**场景动画与 UI 时间轴共用此文件**，改阶段边界只需改这里。
- `src/lib/scene.ts`：`three.js` 渲染引擎（OrbitControls + CSS2DRenderer 标签）。原子 = 实心球 + 菲涅尔辉光；σ 键 = 圆柱；定域 π = 上下双瓣椭球；离域 π = 环状体系用圆环面、链状体系用沿骨架的 Tube。
- `src/lib/importMol.ts`：分子 JSON 校验与标准化（含示例数据 `IMPORT_SAMPLE`）。

### 关键约定

- 分子坐标单位为「Å 量级」，场景会在 `setMolecule` 时自动去质心并自适应相机距离。
- 进度 `progress ∈ [0,1]` 是唯一的成键动画状态：0 = 原子分离，1 = 成键完成。场景侧 `setProgress` 是纯函数式的（只改 transform / opacity），不要在其中创建或销毁对象。
- 键型聚焦通过共享材质的 opacity 与原子辉光强度实现（`applyFocus`），不隐藏对象。
- 新增分子只需往 `MOLECULES` 追加数据；`pi` 表示定域 π 键数量，`piNormals` 指定 π 电子云所在平面的法向（缺省时按分子平面自动推算），`delocalized` 描述离域 π 体系。
- 颜色统一走 `globals.css` 的 `@theme` 变量（`--color-sigma` / `--color-pilocal` / `--color-pideloc` 等）与 `scene.ts` 的 `BOND_COLORS`，两者需保持一致。
