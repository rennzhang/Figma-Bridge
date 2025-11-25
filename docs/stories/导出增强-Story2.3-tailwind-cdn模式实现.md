# Story 2.3: tailwind-cdn 模式实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story2.3 |
| **Story 名称** | tailwind-cdn 模式实现 |
| **所属 Epic** | Epic2-导出模式支持 |
| **优先级** | P0 |
| **预计工作量** | 1 天 |
| **依赖** | Story2.1、Story2.5 |

## 用户故事

作为前端开发者，我希望启用 Tailwind CDN 模式验证导出结果，确保类名可被 Tailwind 正确渲染，同时 styles.css 极小（<5KB），只包含 Tailwind 无法表达的兜底样式。

## 功能描述

### 需要实现

1. **CDN Script 注入**
   - 在 `<head>` 中注入 Tailwind CDN script
   - 支持配置 Tailwind 版本（v3/v4）
   - 支持配置 preflight 开关（默认关闭）
   - 支持自定义 CDN URL

> ⚠️ **Tailwind v4 注意事项**
> - **v3**（默认）：已验证，使用 `tailwind.config` 配置对象
> - **v4**：CDN 用法与 v3 不同（使用 CSS 配置而非 JS），UI 中 v4 选项为**占位符**，实际功能暂未完全适配
> - 建议用户生产环境使用 v3，或等待 v4 适配后再切换

2. **注入模板**

```html
<script>
  tailwind.config = {
    corePlugins: { preflight: false }
  };
</script>
<script src="https://cdn.tailwindcss.com"></script>
<link rel="stylesheet" href="styles.css">
```

3. **CSS 过滤**
   - 调用 `filterUtilityClasses()` 过滤 utility 类
   - styles.css 只保留基础样式和兜底样式
   - 目标大小 <5KB

4. **兜底策略**
   - 本地 utility CSS 始终保留（用于离线/CSP 场景）
   - CDN 加载失败时，页面依然正常显示

## 验收标准

- [ ] HTML 正确注入 Tailwind CDN script
- [ ] preflight 配置正确传递
- [ ] 支持自定义 CDN URL
- [ ] styles.css 大小 <5KB
- [ ] 浏览器中打开，所有 Tailwind 类正确渲染
- [ ] 离线/CDN 失败时，页面仍正常显示（本地 CSS 兜底）

## 技术实现

### 文件修改

- `src/index.ts`（writeOutputPackage 函数）

### 关键代码

```typescript
if (config.styling.mode === 'tailwind-cdn') {
  const tw = config.styling.tailwind || { version: 'v3', preflight: false };
  const cdnUrl = tw.cdnUrl || 'https://cdn.tailwindcss.com';

  finalHeadLinks += `    <script>
    tailwind.config = {
      corePlugins: { preflight: ${tw.preflight} }
    };
  </script>
  <script src="${cdnUrl}"></script>\n`;

  // 过滤 utility 类
  finalCssText = filterUtilityClasses(cssText, '.figma-export');
}
```

## PRD 追溯

- PRD 章节：5.1.2 tailwind-cdn 模式
- PRD 章节：FR1 Tailwind CDN 注入
- PRD 章节：FR4 兜底策略
- 验收标准：AC2 Tailwind CDN 模式
