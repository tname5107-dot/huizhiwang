# Logo Integration Design

**Date**: 2026-06-07
**Status**: Approved
**Summary**: 将 logo/ 文件夹中 14 张教育平台 logo 集成到 EducationPlatformSection 组件，替换首字 fallback。

## Visual Style

方案 D：56×56 (w-14 h-14) 大圆角方块 (`rounded-xl`)，白色背景，微边框 (`border-border/30`)，微阴影 (`shadow-[0_1px_3px_rgba(0,0,0,0.04)]`)。内部 40×40 logo 区域用 `object-contain` 保持原图比例。

## Image Processing

14 张 logo 逐张用 sharp 精修，保留原始特征：

1. `trim` — 去除透明边距
2. `resize` — `fit: inside` 限制在 112×112 (2x retina)，保持比例
3. `extend` — 非正方形补白边到正方形，背景白色
4. `png({ quality: 85, compressionLevel: 9 })` — 压缩
5. 输出到 `public/logos/{id}.png`

## Files Changed

| File | Change |
|------|--------|
| `public/logos/*.png` | 新增 14 张处理后 logo |
| `src/data/educationPlatforms.ts` | 14 平台加 `logo` 字段 |
| `src/components/content/EducationPlatformSection.tsx` | PlatformLogo 支持 img 渲染 |

## Component Spec

```
PlatformLogo({ name, logo }):
  if logo exists → 56×56 white box with img (40×40 contain) + border + shadow
  if no logo    → 56×56 gradient box with first character (existing fallback)

14 platforms with logos → render <img>
4 platforms without (Coursera, 世界数字图书馆, 超星数字图书馆, 知乎) → fallback
```

## Edge Cases

- **图片加载失败**: `<img>` 的 `onError` 隐藏图片，回退到首字 fallback
- **超大原图**: 书香中国 (257KB) → 压缩后预期 <15KB
- **超小原图**: 万方 (59×53)、可汗学院 (48×44) → 放大到合适尺寸，白色背景填充

## Not Changed

- 卡片布局、分类筛选、动画、响应式网格
- 4 个无 logo 平台保留首字 fallback
- educationPlatforms 接口已有 `logo?: string`，无需改类型
