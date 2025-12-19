## 0. 需求背景

- 设计稿 / AI 工具导出一份完整的静态 HTML 页面（例如 `output/index.html`），里面包含：
  - 大量 Tailwind 类名
  - 绝对定位布局
  - 内联 `style`
  - 外部字体 & CSS（Google Fonts / 自定义 `styles.css`）
  - 简单行为脚本（比如你例子里的 `fit()` 缩放脚本）

我们希望自动化地把这类 HTML 转成 **高保真的 React 组件树**，用于后续：

- 让 AI 在 React 层做交互细节、动效、主题适配；
- 长期沉淀出可复用的 UI 组件资产。

**核心要求：**

1. **视觉 & 布局几乎 1:1 还原原始 HTML**（不能“越转越丑”）。
2. 不能改变现有功能逻辑（只做 UI 结构化）。
3. 自动把 DOM 拆分成多颗原子组件树，不是一个巨大的 `<Page />`。
4. 对 LLM 保持「结构只读」：**让 AI 只做命名/语义增强，不随便改 DOM 结构**。

---

## 0.5 操作心智模型（先读这一屏就能开跑）

- **跑通一遍**：按顺序跑三条命令（A→B→C），看到 `src/generated` 下的 TSX，再做校验。
- **单步调试**：每层单独可跑，失败优先看该层日志，别等全部跑完才排错。
- **AI 协作**：AI 只帮命名，不改 DOM；把 snippet 丢给它拿回组件/props 名称即可。
- **输入最小化**：默认只读 `output/index.html`；其他路径可用参数覆盖。
- **输出固定**：所有生成物进 `src/generated/`，路径固定，便于查看/回滚。

---

## 1. 总体目标 & 范围

### 1.1 目标

我们要构建一条三层 pipeline：

1. **A 层：无损 React 化基线**
   - 输入：`output/index.html`
   - 输出：`src/generated/PageRaw.tsx`
   - 这个组件渲染后效果 ≈ 原始 HTML 页面。

2. **B 层：自动组件化**
   - 在 `PageRaw` 的 DOM AST 上自动发现重复 UI 模式（子树）。
   - 生成：
     - 一组原子组件 `src/generated/components/*.tsx`
     - 组合后的页面 `src/generated/Page.tsx`（内部用子组件替换对应 DOM 块）。

3. **C 层：一致性校验**
   - DOM 结构等价校验（AST 层对比）
   - 可选：截图 diff（视觉校验）

### 1.2 非目标（暂不做）

- 不让 LLM「通读整页 HTML 手写组件」。
- 不追求一上来就有完美“人手写级别”的 props 设计，先保证正确性与还原度。
- 不做单位转换（px → rem 等）——那是下一层“设计规范化”的事。

### 1.3 交互体验优化指引

- **单责任命令**：每层对应一条脚本（A/B/C），默认顺序执行；提供 `--from=raw`、`--from=components` 断点参数以跳过已完成阶段。
- **最小输入**：默认读取 `output/index.html`；如果需要自定义输入/输出路径，只开放少量参数，不要求大量 flag。
- **可见日志**：失败时输出「节点路径 / 属性差异 / 子树摘要」而非只有堆栈；成功时打印生成文件路径。
- **防覆盖**：生成前将旧的 `src/generated/*` 备份到 `.backup/`，避免不可回退。
- **预览入口唯一**：统一告诉用户 `npm run km:preview`，不要在多处写不同入口。
- **AI 命名面板**：需要 LLM 命名时，脚本自动打印 prompt 模板与 snippet，用户复制给 AI，拿回命名填入，不让用户猜。

---

## 2. 技术栈 & 关键依赖

**核心环境：**

- Node.js + TypeScript
- React 18+
- 自己的前端构建工具链（Vite/Webpack 均可）

**解析 & 生成：**

- HTML 解析：`parse5` 或 `htmlparser2`（选一个稳定的即可）
- style 解析：`style-to-object`（或同类成熟库，**不要手写 parser**）
- TSX AST 操作：`@babel/parser` + `@babel/types` + `@babel/generator`

**校验：**

- DOM 校验：`jsdom` + `parse5`
- （可选）视觉校验：Playwright / Puppeteer + `pixelmatch`

---

## 3. Pipeline 总览

### 一图流

1. `output/index.html`
   ⬇️ A 层：HTML → React 基线
   → `src/generated/PageRaw.tsx`

2. `PageRaw` 对应的 DOM AST
   ⬇️ B 层：自动组件化
   → `src/generated/components/*.tsx`
   → `src/generated/Page.tsx`

3. `Page.tsx` 渲染结果
   ⬇️ C 层：一致性校验
   - DOM AST 对比
   - （可选）截图 diff

---

## 4. A 层：无损 HTML → React 基线

**动手步骤（友好版）**

1. `npm run km:build:raw`（或直接执行 `ts-node scripts/htmlToReact.ts`）。
2. 看到日志里输出：`generated -> src/generated/PageRaw.tsx` 和 `hooks/useFitViewport.ts`。
3. 如果失败，日志会给出「缺少 .viewport / AST 构建失败」等具体原因，优先检查输入 HTML。

### 4.1 输入输出

- 输入：`output/index.html`
- 输出：`src/generated/PageRaw.tsx`

```tsx
// src/generated/PageRaw.tsx
import React from "react";

export function PageRaw() {
  return (
    <div className="viewport">
      {/* JSX: 结构与原 HTML 中 .viewport 内部几乎完全一致 */}
    </div>
  );
}
```

### 4.2 HTML 解析 & AST 结构

使用 `parse5`：

1. 读取 `output/index.html`：

   ```ts
   const html = fs.readFileSync("output/index.html", "utf-8");
   const document = parse5.parse(html);
   ```

2. 找到 `<body>` 下的 `.viewport` 节点：
   - 在 parse5 AST 上 DFS，找到 `attrs` 中 `class` 包含 `viewport` 的节点。

3. 将 `.viewport` 的子树转成自己的中间 AST：

```ts
type AstNode =
  | {
      type: "element";
      tagName: string;
      props: Record<string, string>;
      children: AstNode[];
    }
  | { type: "text"; value: string };
```

### 4.3 JSX 生成规则（保守策略）

写 `astNodeToJsx(astNode): BabelNode`，规则：

#### (1) 标签

- `tagName` 原样保留（`div`, `span`, `img`, …）。

#### (2) 属性映射

- `class` → `className`
- `for` → `htmlFor`
- 其他属性原样保留：
  - `data-*`、`src`、`alt`、`style`、`id` 等。

#### (3) style 处理（引入成熟库）

- 使用 `style-to-object` 把 style 字符串转为对象：

  ```ts
  import styleToObject from "style-to-object";

  function parseStyle(styleStr: string): Record<string, string> {
    const result: Record<string, string> = {};
    styleToObject(styleStr, (name, value) => {
      // React style key 转换：background-image -> backgroundImage
      const reactKey = toCamelCase(name);
      result[reactKey] = value;
    });
    return result;
  }
  ```

- AST 转 JSX 时：

  ```tsx
  <div
    style={{
      backgroundImage: "linear-gradient(...)",
      boxShadow: "0 0 0 1px rgb(255,212,102)",
    }}
  />
  ```

> 不做任何优化/合并，**只负责无损迁移**。

#### (4) 文本节点

- 保留文本，避免无脑 trim；只在**全是空白字符**的 textNode 并且对布局无影响时可丢弃。
- 中文排版里的一些前导空格最好保留（不做 aggressive trim）。

#### (5) `<head>` 与外部资源

- 所有 CSS / 字体 / Tailwind CDN 引入保持在最终 `public/index.html` 的 `<head>` 中：
  - `styles.css`
  - Google Fonts
  - `https://cdn.tailwindcss.com` + `tailwind.config` 的 inline script

- React 页面不负责重新引入这部分，只依赖全局环境。

#### (6) 行为脚本：`fit()` 示例

- 原 HTML 中的：

  ```html
  <script>
    window.addEventListener('DOMContentLoaded', function() {
      var baseWidth = 1008;
      function fit() { ... }
      fit();
      window.addEventListener('resize', fit);
    });
  </script>
  ```

- 转为 React hook：

  ```tsx
  // src/generated/hooks/useFitViewport.ts
  import { useEffect } from "react";

  export function useFitViewport() {
    useEffect(() => {
      const baseWidth = 1008;
      const viewport = document.querySelector(
        ".viewport"
      ) as HTMLElement | null;

      function fit() {
        if (!viewport) return;
        const scale = window.innerWidth / baseWidth;
        viewport.style.transformOrigin = "top center";
        viewport.style.transform = `scale(${scale})`;
      }

      try {
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
      } catch (e) {
        console.warn("useFitViewport error", e);
      }
    }, []);
  }
  ```

- 在 `PageRaw` 顶层使用：

  ```tsx
  import { useFitViewport } from "./hooks/useFitViewport";

  export function PageRaw() {
    useFitViewport();
    return <div className="viewport">...</div>;
  }
  ```

### 4.4 生成 `PageRaw.tsx`

用 Babel AST 到 TSX 生成，完成后挂到一个固定的预览入口（后面说目录结构时一起讲）。

---

## 5. B 层：自动组件化（结构模式挖掘）

目标：**在保证 DOM 输出不变的前提下**，基于 `PageRaw` 的 UI AST 自动生成原子组件 + 组合页面 `Page.tsx`。

**动手步骤（友好版）**

1. `npm run km:build:components`（或执行 `ts-node scripts/extractComponents.ts`）。
2. 日志会列出被选中的组件模式（score、出现次数）以及生成的组件文件路径。
3. 如果没有命名信息，脚本会打印 LLM prompt 模板和 snippet，复制给 AI 拿回命名，再继续生成。
4. 失败排查：优先看「未找到重复模式」「slot 识别为空」这类提示，再检查输入 AST。

### 5.1 构建 UI AST

可以重用 A 层的 `AstNode`，从 `.viewport` 开始：

```ts
type AstNode = {
  id: string; // 唯一 ID
  type: "element" | "text";
  tagName?: string;
  props?: Record<string, string>; // className, style, data-*, ...
  children?: AstNode[];
  parentId?: string;
};
```

### 5.2 结构哈希 + 类名哈希（structHash + classHash）

为每个元素节点计算：

```ts
structHash(node) = hash(
  node.type,
  node.tagName,
  sorted(attributeNames),   // 只看属性名，不看值
  children.structHash[]
)

classHash(node) = hash(
  normalizedClassTokens(node.props.className)
)
```

> `normalizedClassTokens`：
>
> - 按空格分词、排序；
> - 这样相同 class 集合顺序不同也算同一类。

**候选模式 key = structHash + classHash**
→ 只有结构 + 主要类名都一致的子树，才被认为是同一模式，避免明显“伪组件”。

### 5.3 寻找重复子树（模式挖掘）

1. DFS 全树，统计所有节点的 `(structHash, classHash)`：

   ```ts
   Map<string, AstNode[]>; // key = structHash + '|' + classHash
   ```

2. 过滤条件：
   - 同一 key 的节点数量 ≥ `minOccurrences`（例如 2）
   - 子树节点总数 ≥ `minNodeCount`（例如 5）

这些即为**组件候选模式**。

### 5.4 组件边界选择（greedy，避免太碎）

为每个候选模式计算一个简单 score：

```ts
score = occurrences * nodeCount;
```

1. 按 score 从大到小排序。
2. 维护一个 `coveredNodeIds` 集合。
3. 遍历候选模式：
   - 如果该模式的所有子树根节点都不在 `coveredNodeIds` 中：
     - 选它作为组件模式；
     - 把**所有实例子树**中的所有节点 id 加入 `coveredNodeIds`。

   - 否则跳过（避免被更大的组件覆盖后再选小组件）。

这样优先抽出“大且经常出现”的组件，防止过度碎片化。

### 5.5 props 抽取（slot 识别）

对每个选中的模式：

- 拿该模式的所有实例子树：`instances: AstNode[]`
- 使用第一棵子树作为模板 `template`

逐个节点对比：

1. 文本节点：
   - 如果所有实例在该位置文本相同 → 视为固定文案；
   - 如果有差异 → 记录一个 text slot。

2. 属性值：
   - 对每个属性（`className`, `style`, `src`, …）：
     - 如果所有实例值相同 → 模板内写死；
     - 如果有差异 → 记录为 attr slot（整个值为 props，**暂不拆 variant**）。

生成 slot 描述：

```ts
type Slot = {
  path: number[]; // 从组件根到该节点的子节点索引路径，如 [0, 2, 1]
  type: "text" | "attr";
  attrName?: string; // "className" | "src" | ...
};
```

> 这里先走“粗粒度 props”，不在第一阶段玩什么 `variant='success'` 之类的高阶抽象。
> 这样可靠、不引入额外失真风险。

### 5.6 可选：LLM 辅助命名（不改结构）

你可以在这个阶段引入 LLM 做两件事（可选）：

1. 组件命名：
   - 给它看该模式的 HTML snippet + 简短说明（比如“出现在题目卡片里、像一个提示条”）。
   - 让它输出一个符合规范的组件名：`QuestionHintBadge`、`AnswerOutcomeTag` 等。
   - 再通过脚本验证变量名合法性（不含空格、特殊字符）。

2. props 命名：
   - 给它 slot 列表和对应示例值，包括 text 和 attr。
   - 让它把 `slot1`/`slot2` 改名为 `label`、`score`, `index`, `iconSrc` 等。

> 如果 LLM 返回不合理命名，可以 fallback 回自动命名规则（例如 `Pattern1Slot1`）。

**推荐 prompt（脚本可直接打印，用户复制即可）：**

```
你是前端组件命名助手，只返回 JSON。
输入是一段 HTML 片段和 slots 列表（文本/属性差异）。
要求：
- 不改 DOM 结构，只给组件名和各 slot 对应的 prop 名。
- 使用驼峰英文名，避免缩写。
- 如果不确定，用 pattern1/pattern2 占位。
返回格式：
{
  "componentName": "ExampleCard",
  "props": [
    {"slot": "slot1", "name": "title"},
    {"slot": "slot2", "name": "iconSrc"}
  ]
}
```

**重要：LLM 不写 TSX、不改 DOM，只输出名字。**

### 5.7 组件 TSX 代码生成

对于每个模式：

1. 定义 props 类型（TS）：

```ts
type QuestionHintBadgeProps = {
  slotLabel: string; // 经 LLM/规则命名后
  slotIndex: string;
  // ...
};
```

2. 使用模板 AST + slots 生成 JSX 树：
   - 非 slot 节点：按原始 DOM 属性 + children 生成 JSX；
   - text slot：`{props.slotLabel}`；
   - attr slot：`attrName={props.slotXxx}`。

3. 用 Babel 生成 TSX 文件：

```tsx
// src/generated/components/QuestionHintBadge.tsx
import React from "react";

type QuestionHintBadgeProps = {
  index: string;
  label: string;
};

export function QuestionHintBadge(props: QuestionHintBadgeProps) {
  return (
    <div className="frame ...">
      {/* 对应 slot path 的地方 */}
      <span>{props.index}</span>
      <span>{props.label}</span>
    </div>
  );
}
```

### 5.8 生成 `Page.tsx`（组件化后的页面）

对整棵 UI AST 再跑一遍遍历：

1. 如果当前节点是某个组件实例子树的根：
   - 创建对应 `<ComponentName {...props} />` JSX 节点；
   - 其中 props 值来源于该实例子树中的 slot 对应实际值；
   - 不在 `Page.tsx` 中使用数组 `.map()`，**直接写多个 `<Component />`，暂不引入 key 问题**。

2. 否则，按 A 层逻辑生成普通 JSX（element/text）。

最后生成：

```tsx
// src/generated/Page.tsx
import React from "react";
import { QuestionHintBadge } from "./components/QuestionHintBadge";
// ...

export function Page() {
  return (
    <div className="viewport">
      {/* 原始结构 */}
      <QuestionHintBadge index="3" label="夹岸注数百步" />
      {/* ...其余 DOM/组件 */}
    </div>
  );
}
```

---

## 6. C 层：一致性校验

**动手步骤（友好版）**

1. `npm run km:check:dom`（或执行 `ts-node scripts/checkDomEquivalence.ts`）。
2. 日志输出差异时，包含节点路径、标签/属性/children 差异摘要，便于直接定位。
3. 若开启视觉校验：`npm run km:check:visual`，得到 `raw.png/react.png/diff.png`。
4. 常见失败：字体加载不到（先确认 `public` 下资源是否存在）、Tailwind CDN 未被加载、生成文件被缓存（重启 dev server）。

### 6.1 DOM AST 等价校验（必须有）

脚本：`scripts/checkDomEquivalence.ts`

流程：

1. **原始 DOM：**

   ```ts
   const rawHtml = fs.readFileSync("output/index.html", "utf-8");
   const rawDoc = parse5.parse(rawHtml);
   const rawViewport = findViewport(rawDoc); // 找到 .viewport 节点
   const rawAst = buildAstFromParse5(rawViewport);
   ```

2. **React 渲染 DOM：**

   ```ts
   import { Page } from "../src/generated/Page";
   import ReactDOMServer from "react-dom/server";

   const reactHtml = ReactDOMServer.renderToString(<Page />);
   const reactDoc = parse5.parseFragment(reactHtml);
   const reactAst = buildAstFromParse5(reactDoc);
   ```

3. **AST 比较规则：**

   递归比较 `rawAst` 与 `reactAst`：
   - `type` 一致（element/text）
   - `tagName` 一致（对 element）
   - children 数量一致（允许忽略**纯空白文本节点**）
   - 属性集合一致（忽略以下差异）：
     - boolean 属性输出形式不同（`disabled=""` vs `disabled`）
     - 可以配置忽略的一些内部属性（如 `data-reactroot`）

4. 对比失败时：
   - 打印路径 + 节点差异信息，方便调试；
   - `process.exit(1)`，让 CI fail。

### 6.2 视觉截图 diff（推荐但可阶段二做）

脚本：`scripts/visualDiff.ts`

1. 用 Playwright/Puppeteer：
   - 页面 A：打开原始 `output/index.html` （可放在一个静态 server 下）
   - 页面 B：打开 React app 的 `/km-preview`（渲染 `<Page />`）

2. 相同 viewport，比如 1280x720，分别截 `raw.png` / `react.png`。

3. 用 `pixelmatch` 对比：
   - 计算差异像素占比；
   - 若 > 阈值（如 0.5%），则输出 `diff.png`，并让脚本失败。

> 截图 diff 作为 DOM 校验的兜底，用来捕获：
>
> - CSS 引入顺序导致的覆盖问题
> - 字体加载错误
> - transform/scale 差异

---

## 7. 目录结构 & 预览约定 (V2 Refactored)

我们将生成逻辑收敛在 `packages/bridge-pipeline` 中，利用 Monorepo 优势进行管理。

```txt
packages/bridge-pipeline/
  src/
    react-generator/        # 新增模块
      core/                 # 核心 AST 处理 (A/B/C 层)
        html-parser.ts
        jsx-generator.ts
        component-extractor.ts
      templates/            # 项目模板
        vite-react-ts/      # Standalone 模式的脚手架
      index.ts              # 导出 API 给 Server 使用

    cli.ts                  # CLI 入口

apps/bridge-server/
  src/routes/generate.ts    # 新增 API: POST /api/generate

apps/preview-ui/
  src/components/features/  # 前端集成
    GenerationToolbar.tsx   # "导出 React" 按钮
```

### 7.1 导出模式 (Export Modes)

支持两种产物导出模式，满足不同场景：

1.  **组件模式 (Component Mode)**:
    - 仅输出 `PageRaw.tsx`, `Page.tsx`, `components/*.tsx`, `hooks/`。
    - 适用于：用户手动将代码复制到现有项目中。

2.  **项目模式 (Project Mode)**:
    - 生成完整的 Vite + React + TypeScript 项目。
    - 包含 `package.json`, `vite.config.ts`, `tailwind.config.js`。
    - 适用于：用户下载后直接 `npm install && npm run dev` 运行。

### 7.2 预览与集成

我们将 "React Preview" 作为一个独立的**侧边栏入口**，位于 "Files View" (HTML Preview) 下方：

1.  **Activity Bar**: 新增 "React Preview" 图标（类似 React Logo）。
2.  **Files View 复用**: 点击进入后，自动定位到 `output/react-code/` 目录。
    - **生成操作**: 在此视图顶部保留 "Generate" 按钮。
    - **预览逻辑**:
      - **Project Mode**: 自动 serve 并预览 `vite` 产物。
      - **Component Mode**: 浏览 `.tsx` 源码。

这样将 "设计原稿 (HTML)" 与 "开发产物 (React)" 在导航上清晰分离。

### 7.3 脚本命令 (CLI)

保留 CLI 能力用于 CI/CD 或本地调试：

```json
// packages/bridge-pipeline/package.json
{
  "scripts": {
    "gen:raw": "ts-node src/cli.ts raw --input ./output/index.html",
    "gen:project": "ts-node src/cli.ts project --input ./output/index.html --out ./output/react-code",
    "verify": "ts-node src/cli.ts verify"
  }
}
```

---

## 8. 与 AI 的协作约定（给 km-pro:fe-ui 用）

在 AI 的 system prompt 里写清楚：

1. **不要改：**
   - `scripts/*.ts` 的整体逻辑；
   - `src/main.tsx` / `src/preview/KmPreview.tsx` 的基本结构；
   - `src/generated/PageRaw.tsx` 的 DOM 结构（除非通过专门 pipeline 更新）。

2. **可以改 / 可以生成：**
   - `src/generated/components/*.tsx` 内部的实现（在不改变 DOM 输出的前提下加动效/交互）。
   - `Page.tsx` 的组件组合方式（也要保持 DOM AST 校验通过）。
   - 给组件/props 起更语义化的名字（保持类型兼容）。

3. **预览方式固定：**
   - 一律告诉用户：
     `npm run km:preview`
     在浏览器打开对应地址即可看到效果。

---

## 9. Roadmap / 进阶优化（可以写在文档最后）

后续迭代可以考虑的增强（**不是当前版本必须**）：

1. **className 拆分 + variant props**
   - 把公共 class 固定在组件内部，差异 class 抽成 `variant`。

2. **列表数据化 + key**
   - 将某些明显是列表的结构提取成 `items.map()`，
     并制定 `key` 生成策略（如用原始 DOM 索引或业务 id）。

3. **使用 unified/rehype 重构解析层**
   - 如果团队已经有 Markdown/HTML 内容处理 pipeline，可以统一到 HAST。

4. **ComputedStyle 校验**
   - 在 Playwright 中对关键节点对比 `getComputedStyle`。

5. **SVG/Icon 抽取 & 通用脚本迁移框架**
   - 当出现大量 inline SVG 或复杂遗留脚本时再启动。

---

## 10. 可以对外的一句话总结

> 我们会把静态 HTML 页面接入一条「**无损 → 组件化 → 校验闭环**」的自动化流水线：
> 先用确定性算法把 HTML 转成 1:1 的 React 基线，再从 DOM 结构中自动发现可复用的组件模式，生成原子组件和页面组合代码，最后通过 DOM AST 对比和可选的截图 diff 确认页面视觉不失真。
> 整个过程中，大模型只负责命名和语义增强，不负责结构转换，从而在保证还原度和稳定性的前提下，把 UI 自动化能力开到最大。

这版就是把你原来的方案 + 那位高手的建议综合后的「可落地 v2.0」。
如果你接下来想，我也可以按这个方案给你拆出几个具体脚本的伪实现骨架（比如 `htmlToReact.ts` 的函数结构），方便直接分给同事实现。
