# Epic 2: 导出模式支持

## 基本信息

| 属性 | 值 |
|------|-----|
| **Epic ID** | 导出增强-Epic2 |
| **Epic 名称** | 导出模式支持 |
| **优先级** | P0（核心功能） |
| **预计工作量** | 2-3 天 |
| **依赖** | Epic1（类名覆盖扩展） |
| **PRD 来源** | 5.1 导出模式（新增） |

## 业务价值

- 支持两种导出模式，满足不同集成场景
- `local`：零依赖、离线可用
- `tailwind-cdn`：注入 CDN，最小化本地 CSS，用户可通过删除 CDN 标签自行集成 Tailwind

## 功能范围

### 5.1.1 local 模式（默认）

- 生成 Tailwind-like 类名 + 完整本地 utility CSS
- 零依赖、离线可用
- 输出：`index.html` + `styles.css`

### 5.1.2 tailwind-cdn 模式

- 注入 Tailwind CDN script
- 生成类名 + 最小化本地 CSS（兜底样式）
- 输出：`index.html`（含 CDN）+ `styles.css`（极小）
- CDN 配置：版本（v3/v4）、preflight 开关、CDN URL
- **用户友好**：用户可直接打开 HTML 查看效果，如需集成到项目中，只需删除 CDN 的 script 标签

## 验收标准

### AC2：Tailwind CDN 模式
- `index.html` 包含 Tailwind CDN script
- `styles.css` 大小 <5KB
- 浏览器中打开，所有 Tailwind 类正确渲染
- 离线环境下，页面仍正常显示（本地 CSS 兜底）

## 关联 Stories

| Story ID | 名称 | 优先级 | 状态 |
|----------|------|--------|------|
| Story2.1 | 配置接口 ExportConfig 定义 | P0 | ✅ 已完成 |
| Story2.2 | local 模式实现（默认） | P0 | ✅ 已完成 |
| Story2.3 | tailwind-cdn 模式实现 | P0 | ✅ 已完成 |
| Story2.5 | utility CSS 过滤逻辑 | P0 | ✅ 已完成 |

**注意**：Story2.4 (tailwind-ready 模式) 已移除，原因是用户无法直接查看静态页面效果，不够用户友好。tailwind-cdn 模式已满足需求，用户可通过删除 CDN 标签自行集成。

## 技术要点

- 定义 `ExportConfig` 配置接口
- 修改 `writeOutputPackage()` 函数
- 实现 `filterUtilityClasses()` 函数
- CDN script 注入逻辑

## 风险

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| CDN 性能 | 页面加载卡顿 | 文档说明适用场景 |
| CSP 限制 | CDN 无法加载 | 本地 CSS 兜底 |
| Tailwind v4 API 变化 | 兼容性问题 | 默认 v3，v4 标记 beta |

---

## PRD 原文引用（已调整）

### 5.1 导出模式（新增）

#### 5.1.1 local 模式（默认）
- 生成 Tailwind-like 类名 + 完整本地 utility CSS
- 零依赖、离线可用
- 输出文件：
  - `index.html`（包含类名和行内样式）
  - `styles.css`（包含所有 utility 类的 CSS）

#### 5.1.2 tailwind-cdn 模式
- 注入 Tailwind CDN script
- 生成 Tailwind-like 类名 + 最小化本地 CSS（只保留 Tailwind 无法表达的兜底样式）
- 输出文件：
  - `index.html`（包含 CDN script、类名和行内样式）
  - `styles.css`（极小，只包含基础样式和兜底样式）
- CDN 配置：
  - 版本选择：v3 / v4
  - preflight 开关（默认关闭）
  - CDN URL 可配（支持企业内网镜像）
- **用户友好**：用户可直接打开 HTML 查看效果，如需集成到项目中，只需删除 CDN 的 script 标签

### FR1：Tailwind CDN 注入（功能需求）
当 `styling.mode = tailwind-cdn` 时，在导出 HTML 的 `<head>` 注入：
```html
<script>
  tailwind.config = {
    corePlugins: { preflight: false }
  };
</script>
<script src="https://cdn.tailwindcss.com"></script>
<link rel="stylesheet" href="styles.css">
```

### FR4：兜底策略
- tailwind-cdn 模式下，本地 utility CSS 始终保留（用于离线/CSP 场景）
- 如果 CDN 加载失败，页面依然正常显示（由本地 CSS 兜底）

### AC2：Tailwind CDN 模式（验收标准）
- `index.html` 包含 Tailwind CDN script
- `styles.css` 大小 <5KB（只包含基础和兜底样式）
- 浏览器中打开，所有 Tailwind 类正确渲染
- 离线环境下，页面仍正常显示（本地 CSS 兜底）

**移除原因**：原 PRD 中的 `tailwind-ready` 模式（5.1.3）已移除，因为用户打开静态页面无法查看到效果，用户体验不佳。`tailwind-cdn` 模式已满足需求，用户可通过删除 CDN 标签自行集成。
