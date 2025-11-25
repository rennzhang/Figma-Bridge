# BMAD Skills 路径配置

本配置文件统一定义所有 skill 使用的路径变量，便于项目迁移和维护。

## ⚠️ 使用说明（必读）

执行任何 skill 前，必须：
1. **读取本配置文件**
2. **将 `{变量名}` 替换为对应路径**
3. **使用实际路径执行操作**

示例：`{EPICS_DIR}` → `docs/epics/`

**禁止直接使用变量名作为路径**，如 `{EPICS_DIR}/xxx.md` 是错误的，应为 `docs/epics/xxx.md`

---

## 路径变量表

| 变量名 | 路径 | 说明 |
|--------|------|------|
| `{PRD_DIR}` | `docs/prd/` | PRD 文档目录 |
| `{API_DIR}` | `docs/api/` | API 文档目录 |
| `{EPICS_DIR}` | `docs/epics/` | Epic 文档目录 |
| `{STORIES_DIR}` | `docs/stories/` | Story 文档目录 |
| `{ARCH_DIR}` | `docs/architecture/` | 架构文档目录 |
| `{TECH_DIR}` | `docs/technical/` | 技术文档目录 |
| `{SRC_DIR}` | `src/` | 源代码目录 |
| `{AGENTS_DIR}` | `.claude/commands/bmad/bmm/agents/` | Agent 文件目录 |
| `{LIFECYCLE_DIR}` | `.lifecycle/` | 状态管理目录 |

### Agent 文件

| 变量名 | 路径 | 说明 |
|--------|------|------|
| `{PM_AGENT}` | `.claude/commands/bmad/bmm/agents/pm.md` | 产品经理 |
| `{SM_AGENT}` | `.claude/commands/bmad/bmm/agents/sm.md` | 敏捷教练 |
| `{ARCHITECT_AGENT}` | `.claude/commands/bmad/bmm/agents/architect.md` | 架构师 |
| `{DEV_AGENT}` | `.claude/commands/bmad/bmm/agents/dev.md` | 开发者 |

---

## 文档匹配规则

### PRD 文档
- **目录**: `{PRD_DIR}`
- **备用**: `docs/`、项目根目录
- **优先级**: `*-prd*.md` > `prd-*.md` > `*需求*.md`

### API 文档
- **目录**: `{API_DIR}`
- **匹配**: `*-api.md`、`api-*.md`

### 命名规范

| 类型 | 格式 | 示例 |
|------|------|------|
| Epic | `{需求名}-Epic{序号}-{名称}.md` | `导出增强-Epic1-HTML导出优化.md` |
| Story | `{需求名}-Story{Epic序号}.{Story序号}-{名称}.md` | `导出增强-Story1.1-添加CSS内联.md` |
| 架构 | `{功能名}-架构设计.md` | `导出增强-架构设计.md` |

---

## 源代码目录结构

```
{SRC_DIR}
├── index.ts               # 主入口
├── cli/                   # CLI 命令
├── pipeline/              # 处理管道
├── types/                 # 类型定义
├── utils/                 # 工具函数
├── *Service.ts            # 服务模块
└── {新功能}/              # 新功能模块
    ├── README.md          # 必需
    ├── index.ts           # 必需
    ├── types.ts           # 类型定义
    └── *.ts               # 实现文件
```

---

## 状态管理文件

| 文件 | 路径 | 说明 |
|------|------|------|
| 状态 | `{LIFECYCLE_DIR}status.json` | 当前项目状态 |
| 检查点 | `{LIFECYCLE_DIR}checkpoint.json` | 断点续传 |
| 历史 | `{LIFECYCLE_DIR}history.log` | 执行历史 |
| 错误 | `{LIFECYCLE_DIR}errors.json` | 错误记录 |

---

## 关键词匹配

```javascript
const keywords = {
  '导出': ['导出', 'export', 'HTML', 'CSS'],
  '缓存': ['缓存', 'cache', '性能'],
  '图片': ['图片', 'image', '图像', 'SVG'],
  'Figma': ['Figma', '设计', 'design'],
  '管道': ['管道', 'pipeline', '处理'],
  'CLI': ['CLI', '命令行', 'command'],
};
```

---

## 迁移指南

迁移到新项目时，只需修改**路径变量表**中的路径值：

1. **源码目录**: 根据项目调整 `{SRC_DIR}` 路径
2. **文档目录**: 根据新项目调整 PRD/API 文档位置
3. **关键词映射**: 添加新项目的功能关键词

各 skill 无需修改，自动使用新路径。
