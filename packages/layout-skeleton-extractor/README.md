# layout-skeleton-extractor

基于 cheerio 的 HTML 布局骨架提取器，用于从导出的 HTML 中推断布局类型（flex/grid/stack）、语义名称、装饰性节点、bounds 等，并提供 JSON/YAML/Markdown 树状输出。

> 目前仓库仅保留编译产物 `dist/`，未附带源码/构建脚本，直接从 `dist/index.js` 引用即可。

## 使用示例

```ts
import { extractLayoutSkeleton, toPrettyJSON } from 'layout-skeleton-extractor';

const html = '<body><div style="display:flex;">hello</div></body>';
const result = extractLayoutSkeleton(html, { includeBounds: true });
console.log(toPrettyJSON(result.root));
```
