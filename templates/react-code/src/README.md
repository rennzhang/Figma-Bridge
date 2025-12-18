# src 目录结构约定

```
src/
├── App.tsx              # 入口组件
├── main.tsx             # React 挂载点
├── index.css            # 全局样式
├── generated/           # 自动生成的原始组件（A-Layer）
│   ├── Page.tsx         # 组合页面
│   ├── PageRaw.tsx      # 原始转换结果
│   └── components/      # 提取的原子组件
└── optimized/           # AI 优化后的组件（B-Layer）
    ├── Page.tsx                 # 优化后的页面组件
    ├── component-blueprint.json # 组件结构蓝图
    ├── types.ts                 # 类型定义
    ├── mockData.ts              # Mock 数据
    └── components/              # 优化后的组件
        ├── atoms/               # 原子组件
        └── composites/          # 复合组件
```

## 目录说明

| 目录 | 描述 | 生成方式 |
|-----|------|---------|
| `generated/` | Figma HTML 直接转换的 React 代码 | bridge-pipeline 自动生成 |
| `optimized/` | AI 语义化优化后的生产级代码 | AI 优化流程生成 |

## component-blueprint.json

位于 `optimized/component-blueprint.json`，描述优化后组件的结构元数据，包括：
- 组件层级（atoms/composites）
- 文件路径映射
- 布局策略
- 类型定义
