# Epic 4: 配置面板 UI

## 基本信息

| 属性 | 值 |
|------|-----|
| **Epic ID** | 导出增强-Epic4 |
| **Epic 名称** | 配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 2-3 天 |
| **依赖** | Epic1、Epic2、Epic3 |
| **PRD 来源** | 5.4 配置面板（UI） |

## 业务价值

- 可视化配置管理
- 团队导出规范统一
- 预设快速切换

## 功能范围（重构后）

> 本 Epic4 以 **Preview 页面的 Settings / Export 分组** 为主入口，Figma 插件端后续通过相同配置模型迁移（参考 `export-config-panel-design.md` 的 Phase 2）。

### 5.4.1 导出核心配置（rem / Tailwind CDN / 响应式布局 R1）

本次重构放弃「场景预设」（Desktop / Mobile / React integration）这类**虚场景抽象**，直接暴露对前端最有价值的三个维度：

1. **尺寸单位：是否使用 rem 以及 rem 基数**
2. **样式加载：是否启用 Tailwind CDN，以及 Tailwind 版本（v3/v4）**
3. **自适应布局：是否开启 R1 级别的顶层宽度 vw 覆盖**

#### 1. rem 配置（主入口之一）

- UI 结构：
  - 开关：`Use rem`（是否使用 rem 作为主要尺寸单位）
  - 数字输入：`Rem base (px)`，默认 16，允许前端按需调整
- 底层 ExportConfig 映射：
  - `units.default = 'px' | 'rem'`
  - `units.remBase: number`（>0，否则回退到 16）
  - `units.convertInline` 字段保留在类型中，但被视为**内部废弃字段**：
    - 默认值永远为 `false`
    - 不再有任何配置/预设/UI 能把它设为 `true`
    - 即：**无论是否启用 rem，inline style 中的 px 都不会被转换为 rem**

> 说明：rem 模式仅作用于 Tailwind arbitrary 值 / utility 规则中的 px（例如 `w-[100px]` → `w-[6.25rem]`），不尝试对任意 inline CSS 做侵入式重写，以避免 transform、shadow 等复杂属性被破坏。

#### 2. Tailwind CDN 配置（主入口之一）

- UI 结构：
  - 开关：`Use Tailwind CDN`
  - 单选：`Tailwind version: v3 / v4`
- 底层 ExportConfig 映射：
  - `mode: 'local' | 'tailwind-cdn'`
  - `classExtension: 'conservative' | 'aggressive'`
  - `tailwind: { version: 'v3' | 'v4', preflight: false, cdnUrl?: string }`
- 约束：
  - 仅允许 **v3 / v4** 两档版本；
  - **不支持用户直接输入 CDN URL**，URL 由内部根据 version 生成（或使用内置默认值/内网镜像）。

> 建议默认策略（可在实现中写死）：
> - 关闭 CDN：`mode = 'local'`，`classExtension = 'conservative'`
> - 开启 CDN：`mode = 'tailwind-cdn'`，`classExtension = 'aggressive'`，`tailwind.preflight = false`

#### 3. 响应式布局（实验性）

为未来的自适应布局能力预留轻量配置：

  - 在 Export 面板中提供一个**实验性开关**：
  - 文案示例：
    - `根据设计稿宽度，让顶层布局随视口宽度缩放（实验性）`
  - UI 仅暴露一个布尔开关 `layout.enabled`，不直接暴露复杂参数。

- 对应 ExportConfig 中新增的 `layout` / `responsiveLayout` 子配置（示意）：

  ```ts
  type ResponsiveLayoutConfig = {
    enabled: boolean;           // 是否启用响应式布局
    referenceWidth?: number;    // 设计稿参考宽度，默认从主 Frame 宽度推断
    widthThreshold?: number;    // 触发 viewport 转换的比例阈值，默认 ~0.3
    applyTo?: Array<'frame' | 'section' | 'artboard'>; // 仅对顶层布局节点生效
  };
  ```

- 最小实现范围（R1）：
  - 仅对 `applyTo` 匹配的顶层 Frame / Section 的 **width** 做转换；
  - 算法示意：

    ```ts
    ratio = widthPx / referenceWidth;
    if (ratio >= widthThreshold) {
      width = `${ratio * 100}vw`;   // 使用 viewport 宽度
    } else {
      // 保持原有 px/rem 行为
    }
    ```

  - 高度暂不参与 viewport 转换，避免 100vh 带来的滚动/安全区问题。

> 说明：该能力只针对“页面骨架”级别的宽度，不对组件内细粒度尺寸（按钮宽度、间距、字号等）使用 vw/vh，后者继续沿用 px/rem 体系（Epic3）。

#### 4. 底层配置约束（仅文档，不直接出现在 UI）

为防止实现回退到「乱给用户一堆底层字段」的状态，本 Epic4 对导出配置做以下约束：

- UI 直接暴露的只有：
  - rem 开关 + remBase 数值输入；
  - Tailwind CDN 开关 + Tailwind 版本（v3/v4）选择；
  - Responsive layout（experimental）开关；
- UI **不再暴露** 以下字段：
  - `classExtension`
  - `units.convertInline`
  - `tailwind.cdnUrl`

> 例外：`units.remBase` 作为 rem 模式的核心参数，是**允许在 UI 中编辑的数值字段**，但不会以“底层字段名”的形式呈现给用户，只通过「Rem base (px)」这类文案暴露。

### 5.4.2 持久化与统一配置源

- Preview 端：
  - 使用 `localStorage('figma-bridge-export-config')` 存储当前 ExportConfig（通过适配器封装）；
  - 配置变更时：
    - 更新本地存储；
    - 通过 `/api/export/config` 写入服务端 `currentExportConfig`；
    - 通过 `/api/export/rebuild` 基于缓存 composition 触发即时重建。

- Figma 插件端：
  - 未来 Phase 2 迁移到相同配置模型，使用 `figma.clientStorage` 作为存储适配器；
  - 保持 key 一致（`figma-bridge-export-config`），通过消息通道与主进程同步配置。

## 验收标准

### AC4：配置面板（重构后）

- rem 配置：
  - [ ] Export 分组中存在清晰的「Use rem」开关与「Rem base (px)」数值输入；
  - [ ] 切换开关后，`/api/export/config` 中 `units.default` 在 `'px'` / `'rem'` 间正确切换，`units.remBase` 为正数并在 UI 修改后被正确持久化；
  - [ ] 无论任何配置组合，`units.convertInline` 在 server / pipeline 中都为 `false`，inline style 中的 px 不会被转换为 rem。

- Tailwind CDN 配置：
  - [ ] UI 提供显式的 `Use Tailwind CDN` 开关与 `Tailwind version: v3 / v4` 单选；
  - [ ] 关闭 CDN 时，`/api/export/config` 中 `mode = 'local'` 且 `tailwind` 可以为空或仅作占位；
  - [ ] 开启 CDN 时，`mode = 'tailwind-cdn'`，`tailwind.version ∈ { 'v3', 'v4' }` 且 `tailwind.preflight = false`；
  - [ ] UI 中不提供任何自定义 URL 输入，最终 HTML/CSS 只会使用系统内建的 CDN URL 或配置。

- 响应式布局（实验性）：
  - [ ] Export 面板提供一个清晰标注为“实验性”的 Responsive Layout 开关；
  - [ ] 开启后，仅对顶层布局节点的 width 应用 vw 转换，视觉行为符合设计稿预期；
  - [ ] 关闭后，导出行为与当前稳定版保持一致。

- 持久化与更新：
  - [ ] Preview 端 Export 面板配置在刷新后仍然保留（localStorage + /api/export/config）；
  - [ ] 配置变更自动触发 `/api/export/rebuild`，无需重新从 Figma 导出；
  - [ ] 服务端 `currentExportConfig` 成为 ExportConfig 的单一真相源。

## 关联 Stories

| Story ID | 名称 | 优先级 |
|----------|------|--------|
| Story4.1 | 配置面板 UI 组件开发（rem / CDN / 实验性布局） | P2 |
| Story4.2 | 导出配置选项实现（rem + Tailwind CDN） | P2 |
| Story4.3 | 响应式布局 R1（顶层 width→vw）实现 | P2 |
| Story4.4 | Tailwind CDN 模式与布局默认策略 | P2 |
| Story4.5 | 配置持久化实现 | P2 |

## 技术要点

- Figma 插件 UI 组件开发
- localStorage 配置存储
- JSON 导入/导出功能
- 配置联动逻辑

## 风险

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| UI 复杂度 | 开发时间增加 | 分组设计，逐步实现 |
| 配置迁移 | 旧配置失效 | 版本兼容处理 |

---

## PRD 原文引用

### 5.4 配置面板（UI）

#### 5.4.1 配置项分组
1. **导出模式**
   - 单选：local / tailwind-cdn / tailwind-ready
   - Tailwind 配置（仅 tailwind-cdn 模式显示）：
     - 版本：v3 / v4
     - preflight：开关
     - CDN URL：文本输入（可选）

2. **类名策略**
   - 单选：conservative / aggressive

3. **单位系统**
   - 默认单位：px / rem
   - rem 基准值：数字输入（默认 16）
   - 转换行内样式：开关（默认关闭）

4. **预设**（快速配置）
   - 桌面端（默认）：local + px + conservative
   - 移动端：local + rem + aggressive
   - React 集成：tailwind-cdn + px + aggressive

#### 5.4.2 持久化
- 配置存储在插件 localStorage
- 支持导入/导出配置文件（JSON）

### AC4：配置面板（验收标准）
- UI 正确显示所有配置项
- 切换模式时，相关配置项联动显示/隐藏
- 配置持久化，刷新插件后配置保留
- 预设功能正常，一键切换配置
