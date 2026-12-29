# 宣纸上的知识殿堂 — 宋代水墨风 UI 重设计

Date: 2026-06-01

## 1. 概览

**核心隐喻**：整个页面不是"网页"，而是一幅活的宋代手卷。用户不是在"浏览"，而是在"展卷阅读"。

**One unforgettable thing**: 页面背景是一幅完整的宋代山水画——远山的墨色随滚动深浅变化，云雾在不同板块间流动，内容卡片像题跋一样"贴"在画上。

### 设计方向

| 维度 | 决策 |
|------|------|
| 背景风格 | 宋代山水画风（董源/范宽风格：层叠山峦、松林剪影、大面积留白） |
| 字体方案 | Web 字体加载（Ma Shan Zheng、Noto Serif SC、ZCOOL XiaoWei） |
| 色彩体系 | 纯黑白 + 宣纸米黄 + 朱砂红点缀 |
| 组件深度 | 全面改造（按钮/卡片/输入框/标签/菜单） |

## 2. 色彩体系

| Token | 色值 | 角色 |
|-------|------|------|
| `--ink-black` | `#1a1a1a` | 主文字色，浓墨 |
| `--ink-dark` | `#3d3d3d` | 次要文字，淡墨 |
| `--ink-gray` | `#787878` | 辅助文字，宿墨 |
| `--ink-light` | `#b0b0b0` | 边框/分割线，水痕 |
| `--paper` | `#f5f0e8` | 宣纸底色，暖米白 |
| `--paper-dark` | `#ebe4d8` | 卡片/面板背景，旧纸 |
| `--vermillion` | `#c43a31` | 印章红，仅用于最关键强调 |

**关键原则：没有蓝色**。链接不用蓝，用墨色下划线或加粗。状态反馈用墨色浓淡而非红绿。

## 3. 字体体系

| 层级 | 字体 | 用途 |
|------|------|------|
| 展示 | Ma Shan Zheng | 首页大标题、Logo |
| 标题 | Noto Serif SC Bold | 页面标题、卡片标题 |
| 正文 | Noto Serif SC Regular | 段落、列表、描述 |
| UI | ZCOOL XiaoWei | 按钮、标签、导航 |
| 印章 | Ma Shan Zheng + CSS旋转 | 标签、水印 |

## 4. 背景山水画 — 五层架构

```
Layer 0: 宣纸底 (CSS background-color + SVG feTurbulence noise)
Layer 1: 远山 (SVG path, opacity 0.12, 淡墨皴法)
Layer 2: 中景松林 (SVG silhouettes, opacity 0.20)
Layer 3: 云雾 (CSS blur 40px + animation, 水平漂移)
Layer 4: 前景墨竹/枯枝 (SVG, opacity 0.35, 仅桌面端边缘)
```

响应式降级：桌面端五层 → 平板三层(宣纸+远山+云雾) → 移动端仅宣纸纹理。

## 5. 组件改造

### Button
- Default: 透明底 + 1.5px 墨色边框 + hover 墨渗扩散阴影
- Primary: 墨色实心 + 宣纸色文字 + active scale(0.97)
- Ghost: 无边框 + hover 底部淡墨下划线

### Card
- 宣纸残片: `--paper-dark` 底色 + 1px 淡墨边框
- 顶部撕纸效果（::before clip-path）
- Hover: 上浮 2px + 阴影加深

### Input
- 底部单线边框（无四边框）
- Focus: 线变粗 2px + 颜色变墨色 + 300ms 过渡

### Badge
- 旋转 -3°~+3° + `--vermillion` 色边框 + Ma Shan Zheng 字体
- 如印章钤印

### Dropdown
- `--paper` 底色 + 直角 + 淡墨分隔线
- Hover: 浅墨色背景

## 6. 页面改造

### Header
- Logo 用 Ma Shan Zheng + 朱红方印
- 导航用 ZCOOL XiaoWei
- 滚动加深背景 + 底部阴影

### HomePage Hero
- 大标题 Ma Shan Zheng 60px+，配朱红印章
- 完整五层山水背景
- CTA 用 Primary 墨色实心按钮

### 列表页
- 标题左侧竖墨线装饰
- 卡片分类印章 Badge

### 详情页
- 正文区 max-width 680px 居中
- 首字大（::first-letter Ma Shan Zheng）
- 段落间距 1.2em

### 登录/注册页
- 居中素笺卡片 + 背景仅宣纸+淡远山
- 标题用 Ma Shan Zheng

## 7. 实施顺序

1. 字体加载 (index.html)
2. CSS Token 更新 (index.css)
3. 山水背景组件 (MountainBackground.tsx)
4. 基础组件改造 (button/card/badge/input)
5. 布局组件 (Header/AppLayout)
6. 页面适配 (HomePage → 列表页 → 详情页 → 登录页)
