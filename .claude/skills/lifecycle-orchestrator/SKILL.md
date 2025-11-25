---
name: lifecycle-orchestrator
description: 基于 BMAD 编排器的全生命周期开发管理器，自动协调 Epic 创建、检查、架构设计、代码开发、API 集成的完整流程。具备断点续传、状态追踪、质量保障机制。
---

# BMAD 全生命周期编排器

基于 BMAD 编排器的完整开发生命周期管理，实现从 PRD 到上线的全流程自动化。当用户不清楚具体开发流程时，必须使用此编排器进行整体把控。

## 🎯 核心目标

- **一句话开发**：用户只需描述需求，系统自动完成整个开发周期
- **状态追踪**：实时记录项目状态，支持断点续传
- **质量保证**：每个环节都有严格的检查机制
- **上下文保持**：确保步骤间信息不丢失
- **智能调度**：根据项目状态自动选择下一步操作

## 📁 状态管理

### 状态文件结构
```
{LIFECYCLE_DIR}
├── status.json          # 当前项目状态
├── checkpoint.json      # 断点续传检查点
├── history.log          # 执行历史记录
├── errors.json          # 错误记录和处理方案
└── context/             # 上下文信息
    ├── prd.json         # PRD 解析结果
    ├── epics.json       # Epic 结构
    ├── stories.json     # Story 清单
    └── architecture.json # 架构设计
```

### 状态定义
```typescript
interface ProjectStatus {
  phase: 'idle' | 'epic-creation' | 'epic-check' | 'architecture' | 'development' | 'integration' | 'completed';
  currentStep: string;
  totalSteps: number;
  progress: number;
  lastUpdate: string;
  errors: string[];
  warnings: string[];
  completedTasks: string[];
  pendingTasks: string[];
}
```

## 🔄 执行流程

### 阶段1：智能分析与启动
```
用户输入 → 关键词提取 → 文档查找 → 状态初始化 → 执行计划生成
```

**自动检测机制：**
1. **项目状态扫描**：检查是否存在进行中的开发任务
2. **文档完整性验证**：确认 PRD、API 文档存在且可读
3. **环境准备检查**：验证项目目录结构和依赖
4. **历史记录分析**：读取之前的执行历史和错误记录

### 阶段2：Epic 创建与验证
```
PM 代理分析 → Epic 自动生成 → Story 拆分 → 质量检查 → 用户确认
```

**自动化执行：**
- 调用 `step1-epic-creator` skill 创建 Epic 和 Story
- 调用 `step2-epic-check` skill 验证对齐性
- 智能处理大文档分片（>1000行自动分片）
- 生成完整的 Epic 索引和依赖关系图

### 阶段3：架构设计
```
架构分析 → 模块设计 → 目录结构 → 技术选型 → 文档输出
```

**架构自动化：**
- 调用 `step3-architecture-design` skill
- 基于 Epic 结构生成对应的架构设计
- 自动处理模块结构和接口设计
- 创建完整的架构文档和 README

### 阶段4：代码开发
```
Story 排序 → 代码生成 → 质量检查 → 测试覆盖 → 状态更新
```

**开发协调：**
- 调用 `step4-code-dev` skill 按 Story 粒度开发
- 自动处理 Mock 数据和 QA 测试
- 实时更新开发进度和代码质量报告
- 支持并行开发多个 Story

### 阶段5：测试验证
```
代码检查 → 测试执行 → 功能验证 → 问题修复 → 交付准备
```

**验证保障：**
- 调用 `step5-api-integration` skill（已重命名为 test-integration）
- 执行 lint 和 build 检查
- 完整的功能测试验证
- 生成交付准备清单

## ⚠️ 阶段门禁（严格执行）

**核心原则**：
1. **每个阶段必须完全完成并验证通过后，才能进入下一阶段**
2. **每个阶段完成后必须暂停，等待用户明确确认后才能继续**
3. **禁止自动连续执行多个阶段**
4. **禁止跳过或部分完成**

**强制暂停点**：
- ✅ Epic 创建完成 → **暂停** → 等待用户确认
- ✅ Epic 检查完成 → **暂停** → 等待用户确认
- ✅ 架构设计完成 → **暂停** → 等待用户确认
- ✅ 代码开发完成 → **暂停** → 等待用户确认
- ✅ 测试验证完成 → **暂停** → 等待用户确认

### 各阶段完成标准

| 阶段 | 完成标准 | 验证方式 |
|------|----------|----------|
| **Epic 创建** | PRD 所有功能点都有对应 Epic/Story | 对照 PRD 逐项检查 |
| **Epic 检查** | 所有 Epic/Story 通过 PM+SM 审核 | step2-epic-check 无错误 |
| **架构设计** | 所有 Epic 都有完整的 MVVM 架构文档 | 检查 architecture/ 目录完整性 |
| **代码开发** | 所有 Story 开发完成并通过 QA | lint + build + 功能验证 |
| **API 集成** | 所有接口联调通过自测 | curl 验证 + 浏览器验证 |

### 门禁检查流程

```typescript
function canProceedToNextPhase(currentPhase: Phase): boolean {
  const completionStatus = checkPhaseCompletion(currentPhase);

  if (!completionStatus.allTasksCompleted) {
    console.error(`❌ 阶段未完成: ${completionStatus.pendingTasks.join(', ')}`);
    return false;
  }

  if (!completionStatus.qualityChecked) {
    console.error(`❌ 质量检查未通过: ${completionStatus.errors.join(', ')}`);
    return false;
  }

  return true;
}
```

### 禁止行为

- ❌ Epic/Story 未覆盖所有 PRD 功能点就进入架构设计
- ❌ 架构文档不完整就开始代码开发
- ❌ Story 开发未完成就进入 API 集成
- ❌ API 集成未自测就通知用户完成

### 异常处理

当阶段无法完成时：
1. **记录阻塞原因**到 `errors.json`
2. **通知用户**具体问题和解决建议
3. **暂停流程**等待用户确认或手动干预
4. **禁止自动跳过**到下一阶段

## 🛡️ 质量保障机制

### 1. 断点续传
```typescript
class CheckpointManager {
  saveCheckpoint(context: ExecutionContext) {
    // 保存当前执行状态
    // 保存内存上下文
    // 记录已完成的步骤
  }

  loadCheckpoint(): ExecutionContext {
    // 恢复执行状态
    // 重新加载上下文
    // 验证数据完整性
  }
}
```

### 2. 错误恢复
- **自动重试机制**：失败后自动重试3次
- **降级处理**：无法自动恢复时转入手动模式
- **错误记录**：详细记录错误信息和解决方案
- **用户通知**：及时通知用户需要干预的情况

### 3. 上下文管理
- **内存优化**：大文档分片处理，避免内存溢出
- **状态同步**：实时同步各步骤间的状态变化
- **数据验证**：每步完成后验证数据完整性
- **版本控制**：支持项目状态回滚到任意检查点

## 🚀 智能调度算法

### 优先级计算
```typescript
interface TaskPriority {
  businessValue: number;    // 业务价值 (0-10)
  technicalComplexity: number; // 技术复杂度 (0-10)
  dependencies: number;     // 依赖数量
  riskLevel: number;       // 风险等级 (0-10)
  estimatedHours: number;  // 预估工时
}

function calculatePriority(task: Task): number {
  const score = (task.businessValue * 2) - task.technicalComplexity -
                (task.dependencies * 0.5) - task.riskLevel;
  return Math.max(0, Math.min(10, score));
}
```

### 执行策略
1. **关键路径优先**：优先处理阻塞其他任务的关键路径
2. **价值驱动**：高业务价值的 Story 优先开发
3. **风险缓解**：高风险任务提前处理
4. **资源优化**：合理分配开发资源，避免瓶颈

## 🎮 用户交互

### 一键启动模式
```
用户："开发一个用户管理系统"

编排器：
✓ 检测到 PRD 文档：docs/ai-generates/raw-docs/prd-用户管理-cleaned.md
✓ 检测到 API 文档：docs/ai-generates/user-system/user-api.yaml
✓ 初始化项目状态...
✓ 启动全生命周期开发流程...

[自动执行所有阶段，用户可实时查看进度]
```

### 智能问答模式
```
用户："现在开发到哪个阶段了？"

编排器：
当前状态：开发阶段 (60%)
已完成：
  ✓ Epic 创建 (5个Epic, 23个Story)
  ✓ 架构设计 (MVVM三层结构)
  ✓ 前端开发 (15/23 Story)

进行中：
  🔄 Story-用户登录界面开发
  ⏳ Story-权限管理功能
```

### 断点续传模式
```
用户："继续上次中断的开发"

编排器：
检测到中断点：Story-商品列表API集成
错误原因：后端服务连接超时
建议方案：
1. 检查后端服务状态
2. 更新API配置
3. 重试当前Story

请选择处理方式：[1/2/3]
```

## 🔧 技术实现

### 核心类结构
```typescript
class LifecycleOrchestrator {
  private statusManager: StatusManager;
  private checkpointManager: CheckpointManager;
  private skillExecutor: SkillExecutor;
  private contextManager: ContextManager;

  async execute(userInput: string): Promise<ExecutionResult> {
    // 1. 分析用户意图
    // 2. 检查项目状态
    // 3. 制定执行计划
    // 4. 协调各skill执行
    // 5. 监控执行进度
    // 6. 处理异常和恢复
  }
}
```

### 执行监控
```typescript
interface ExecutionMonitor {
  onProgressUpdate(progress: number, message: string): void;
  onStepComplete(step: string, result: any): void;
  onError(error: Error, context: any): void;
  onWarning(warning: string, context: any): void;
  onCompletion(result: ExecutionResult): void;
}
```

## 📊 性能优化

### 1. 内存管理
- **流式处理**：大文件采用流式读取和处理
- **分片执行**：大型PRD自动分片处理
- **垃圾回收**：及时清理不再使用的上下文
- **缓存策略**：智能缓存常用文档和解析结果

### 2. 并发控制
- **限流机制**：避免同时执行过多任务
- **优先级队列**：重要任务优先处理
- **资源池化**：复用skill实例和连接
- **超时控制**：防止长时间阻塞

### 3. 错误预防
- **前置检查**：执行前验证所有依赖
- **边界测试**：处理各种边界情况
- **降级方案**：异常情况下的备用方案
- **监控告警**：实时监控执行状态

## 🚫 严格限制

### 必须验证的环节
1. **PRD完整性**：确保所有功能点被覆盖
2. **架构合理性**：架构设计符合项目规范
3. **代码质量**：通过 ESLint 和类型检查
4. **测试覆盖**：每个 Story 都有对应的测试
5. **文档同步**：相关 README 同步更新

## 📋 执行清单

### 启动前检查
- [ ] PRD文档存在且可读
- [ ] API文档存在且格式正确
- [ ] 项目目录结构完整
- [ ] 必要的skill文件存在
- [ ] 状态目录可写入

### 执行中监控
- [ ] 每步完成都有状态更新
- [ ] 错误及时记录和处理
- [ ] 内存使用在合理范围
- [ ] 用户通知及时准确
- [ ] 检查点定期保存

### 完成后验证
- [ ] 所有Epic和Story创建完成
- [ ] 架构文档完整输出
- [ ] 代码通过质量检查
- [ ] API集成测试通过
- [ ] 文档同步更新

## 🎯 使用方式

### 基本命令
```bash
# 启动全生命周期开发
skill: "lifecycle-orchestrator"

# 查看当前状态
lifecycle-orchestrator:status

# 继续中断的开发
lifecycle-orchestrator:resume

# 重新开始某个阶段
lifecycle-orchestrator:restart --phase=epic-creation
```

### 用户输入示例
```
"开发一个完整的电商系统"
"继续上次中断的开发"
"查看当前开发进度"
"重新检查所有Epic"
"生成架构设计文档"
```

## ⚡ 紧急处理

### 系统崩溃恢复
1. **自动检测启动时异常状态**
2. **读取最近的检查点信息**
3. **分析崩溃原因和影响范围**
4. **提供恢复方案选项**
5. **执行恢复操作**

### 数据损坏处理
1. **验证状态文件完整性**
2. **尝试从备份恢复**
3. **重新生成损坏的文档**
4. **通知用户处理结果**

这个编排器skill将成为整个BMAD流程的核心控制器，确保在任何情况下都能顺利完成整个开发周期。