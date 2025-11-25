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

## 功能范围

### 5.4.1 配置项分组

**1. 导出模式**
- 单选：local / tailwind-cdn / tailwind-ready
- Tailwind 配置（仅 tailwind-cdn 显示）：
  - 版本：v3 / v4
  - preflight：开关
  - CDN URL：文本输入（可选）

**2. 类名策略**
- 单选：conservative / aggressive

**3. 单位系统**
- 默认单位：px / rem
- rem 基准值：数字输入（默认 16）
- 转换行内样式：开关（默认关闭）

**4. 预设（快速配置）**
- 桌面端（默认）：local + px + conservative
- 移动端：local + rem + aggressive
- React 集成：tailwind-cdn + px + aggressive

### 5.4.2 持久化

- 配置存储在插件 localStorage
- 支持导入/导出配置文件（JSON）

## 验收标准

### AC4：配置面板
- UI 正确显示所有配置项
- 切换模式时，相关配置项联动显示/隐藏
- 配置持久化，刷新插件后配置保留
- 预设功能正常，一键切换配置

## 关联 Stories

| Story ID | 名称 | 优先级 |
|----------|------|--------|
| Story4.1 | 配置面板 UI 组件开发 | P2 |
| Story4.2 | 导出模式选择器实现 | P2 |
| Story4.3 | 类名策略和单位配置实现 | P2 |
| Story4.4 | 预设功能实现 | P2 |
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
