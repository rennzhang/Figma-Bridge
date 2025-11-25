# 导出增强 - Epic 总览

## 项目信息

| 属性 | 值 |
|------|-----|
| **需求名称** | 导出增强 |
| **PRD 来源** | `docs/brownfield-prd-export-enhancement.md` |
| **创建日期** | 2025-11-25 |
| **版本** | v2.1（修正版） |

## 目标概述

- **G1**：支持三种导出模式（local/tailwind-cdn/tailwind-ready）
- **G2**：扩展类名覆盖范围，减少行内样式 35-45%
- **G3**：支持 px→rem 转换
- **G4**：新增配置面板 UI

## Epic 列表

| Epic ID | Epic 名称 | 优先级 | 预计工作量 | 依赖 |
|---------|----------|--------|-----------|------|
| [Epic1](./导出增强-Epic1-类名覆盖扩展.md) | 类名覆盖扩展 | P0 | 3-5 天 | 无 |
| [Epic2](./导出增强-Epic2-导出模式支持.md) | 导出模式支持 | P0 | 2-3 天 | Epic1 |
| [Epic3](./导出增强-Epic3-rem转换功能.md) | rem 转换功能 | P1 | 1-2 天 | Epic1 |
| [Epic4](./导出增强-Epic4-配置面板UI.md) | 配置面板 UI | P2 | 2-3 天 | Epic1,2,3 |

## 推荐开发顺序

```
Epic1（类名覆盖扩展）
    ↓
Epic2（导出模式支持）  →  Epic3（rem 转换功能）
    ↓                        ↓
    └────────────────────────┘
                ↓
        Epic4（配置面板 UI）
```

**说明**：
1. Epic1 是基础，必须先完成
2. Epic2 和 Epic3 可并行开发（依赖 Epic1，但彼此独立）
3. Epic4 需要等待前三个 Epic 完成（UI 需要调用所有配置功能）

## Story 总览

### Epic1: 类名覆盖扩展（5 个 Story）

| Story ID | Story 名称 | 优先级 | 文件路径 |
|----------|-----------|--------|----------|
| Story1.1 | 颜色类名转换实现 | P0 | [链接](../stories/导出增强-Story1.1-颜色类名转换实现.md) |
| Story1.2 | 透明度和 z-index 类名实现 | P0 | [链接](../stories/导出增强-Story1.2-透明度和z-index类名实现.md) |
| Story1.3 | 边框和阴影类名实现 | P0 | [链接](../stories/导出增强-Story1.3-边框和阴影类名实现.md) |
| Story1.4 | 策略配置和类名白名单扩展 | P0 | [链接](../stories/导出增强-Story1.4-策略配置和类名白名单扩展.md) |
| Story1.5 | utility-css 生成规则扩展 | P0 | [链接](../stories/导出增强-Story1.5-utility-css生成规则扩展.md) |

### Epic2: 导出模式支持（5 个 Story）

| Story ID | Story 名称 | 优先级 | 文件路径 |
|----------|-----------|--------|----------|
| Story2.1 | 配置接口 ExportConfig 定义 | P0 | [链接](../stories/导出增强-Story2.1-配置接口ExportConfig定义.md) |
| Story2.2 | local 模式实现（默认） | P0 | [链接](../stories/导出增强-Story2.2-local模式实现.md) |
| Story2.3 | tailwind-cdn 模式实现 | P0 | [链接](../stories/导出增强-Story2.3-tailwind-cdn模式实现.md) |
| Story2.4 | tailwind-ready 模式实现 | P1 | [链接](../stories/导出增强-Story2.4-tailwind-ready模式实现.md) |
| Story2.5 | utility CSS 过滤逻辑 | P0 | [链接](../stories/导出增强-Story2.5-utility-CSS过滤逻辑.md) |

### Epic3: rem 转换功能（4 个 Story）

| Story ID | Story 名称 | 优先级 | 文件路径 |
|----------|-----------|--------|----------|
| Story3.1 | unit-converter 模块创建 | P1 | [链接](../stories/导出增强-Story3.1-unit-converter模块创建.md) |
| Story3.2 | 类名 rem 转换实现 | P1 | [链接](../stories/导出增强-Story3.2-类名rem转换实现.md) |
| Story3.3 | 行内样式 rem 转换实现 | P1 | [链接](../stories/导出增强-Story3.3-行内样式rem转换实现.md) |
| Story3.4 | 根字号锁定注入 | P1 | [链接](../stories/导出增强-Story3.4-根字号锁定注入.md) |

### Epic4: 配置面板 UI（5 个 Story）

| Story ID | Story 名称 | 优先级 | 文件路径 |
|----------|-----------|--------|----------|
| Story4.1 | 配置面板 UI 组件开发 | P2 | [链接](../stories/导出增强-Story4.1-配置面板UI组件开发.md) |
| Story4.2 | 导出模式选择器实现 | P2 | [链接](../stories/导出增强-Story4.2-导出模式选择器实现.md) |
| Story4.3 | 类名策略和单位配置实现 | P2 | [链接](../stories/导出增强-Story4.3-类名策略和单位配置实现.md) |
| Story4.4 | 预设功能实现 | P2 | [链接](../stories/导出增强-Story4.4-预设功能实现.md) |
| Story4.5 | 配置持久化实现 | P2 | [链接](../stories/导出增强-Story4.5-配置持久化实现.md) |

## 统计信息

| 维度 | 数量 |
|------|------|
| Epic 总数 | 4 |
| Story 总数 | 19 |
| P0 Story | 10 |
| P1 Story | 5 |
| P2 Story | 5 |
| 预计总工作量 | 9-15 天 |

## 验收标准映射

| 验收标准 | 关联 Epic | 关联 Story |
|----------|----------|-----------|
| AC1: 类名覆盖扩展 | Epic1 | Story1.1-1.5 |
| AC2: Tailwind CDN 模式 | Epic2 | Story2.3, Story2.5 |
| AC3: rem 转换 | Epic3 | Story3.1-3.4 |
| AC4: 配置面板 | Epic4 | Story4.1-4.5 |

## 风险清单

| 风险 ID | 风险描述 | 影响 | 缓解措施 |
|---------|---------|------|----------|
| R1 | 类爆炸（任意值类过多） | HTML 体积增大 | 颜色归一化减少重复类 |
| R2 | Tailwind CDN 性能 | 页面加载卡顿 | 文档说明适用场景 |
| R3 | rem 精度问题 | 像素不对齐 | 保留 3 位小数，定位属性不转换 |
| R4 | 颜色格式不一致 | 重复类 | 统一格式化处理 |
| R5 | 浏览器兼容性 | Tailwind v4 API 变化 | 默认 v3，v4 标记 beta |
| R6 | 背景和阴影边界情况 | 行内样式减少不达预期 | 文档明确适用场景 |

## 技术文件改动清单

| 文件路径 | 改动类型 | 关联 Story |
|----------|---------|-----------|
| `src/utils/tailwind-mapper.ts` | 修改 | Story1.1-1.4 |
| `src/utils/utility-css.ts` | 修改 | Story1.5 |
| `src/utils/unit-converter.ts` | 新建 | Story3.1-3.3 |
| `src/types/config.ts` | 新建 | Story2.1 |
| `src/index.ts` | 修改 | Story2.2-2.5, Story3.4 |
| 插件 UI 代码 | 修改 | Story4.1-4.5 |

---

**文档版本**：v1.0
**创建日期**：2025-11-25
**创建者**：PM Agent (John)
