#!/usr/bin/env node
/**
 * 打包脚本 - 创建可分发的 km-figma2code-dist 包
 * 
 * 使用方法：
 *   pnpm run pack:dist
 * 
 * 输出：
 *   dist/km-figma2code-dist.zip
 */

import * as esbuild from 'esbuild';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const OUTPUT_DIR = path.join(DIST_DIR, 'km-figma2code');

// 清理并创建输出目录
function ensureCleanDir(dir: string) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true });
  }
  fs.mkdirSync(dir, { recursive: true });
}

// 递归复制目录
function copyDir(src: string, dest: string) {
  if (!fs.existsSync(src)) {
    console.warn(`警告: 源目录不存在 ${src}`);
    return;
  }
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '.git') {
        copyDir(srcPath, destPath);
      }
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

async function main() {
  console.log('🚀 开始打包 km-figma2code-dist...\n');

  // 1. 确保先构建
  console.log('📦 构建项目...');
  execSync('pnpm build:workspace', { cwd: ROOT, stdio: 'inherit' });

  // 2. 清理输出目录
  console.log('\n🧹 清理输出目录...');
  ensureCleanDir(OUTPUT_DIR);

  // 3. 使用 esbuild 打包 bridge-server
  console.log('\n📦 使用 esbuild 打包 bridge-server...');
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'apps/bridge-server/src/index.ts')],
    bundle: true,
    platform: 'node',
    target: 'node18',
    outfile: path.join(OUTPUT_DIR, 'index.js'),
    sourcemap: false,
    minify: false, // 保留可读性，便于调试
    format: 'cjs',
    // 不使用 external，打包所有依赖
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    // 处理 __dirname
    banner: {
      js: `
const __bundle_dirname = __dirname;
const __bundle_filename = __filename;
`,
    },
  });

  // 4. 创建 bundle 标记文件
  console.log('\n📝 创建 bundle 标记文件...');
  fs.writeFileSync(path.join(OUTPUT_DIR, '.bundle-root'), '');

  // 5. 复制静态资源
  console.log('\n📂 复制静态资源...');
  
  // preview-ui dist
  copyDir(
    path.join(ROOT, 'apps/preview-ui/dist'),
    path.join(OUTPUT_DIR, 'apps/preview-ui/dist')
  );

  // figma-plugin - 将 code.js 和 ui.html 放到子目录，manifest.json 放到根目录并调整路径
  const pluginSrc = path.join(ROOT, 'apps/figma-plugin');
  const pluginDest = path.join(OUTPUT_DIR, 'figma-plugin');
  fs.mkdirSync(pluginDest, { recursive: true });
  fs.copyFileSync(path.join(pluginSrc, 'code.js'), path.join(pluginDest, 'code.js'));
  fs.copyFileSync(path.join(pluginSrc, 'ui.html'), path.join(pluginDest, 'ui.html'));
  
  // 读取原始 manifest.json 并调整路径
  const manifestContent = fs.readFileSync(path.join(pluginSrc, 'manifest.json'), 'utf-8');
  const manifest = JSON.parse(manifestContent);
  manifest.main = 'figma-plugin/code.js';
  manifest.ui = 'figma-plugin/ui.html';
  fs.writeFileSync(path.join(OUTPUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

  // locales
  copyDir(path.join(ROOT, 'locales'), path.join(OUTPUT_DIR, 'locales'));

  // templates
  copyDir(path.join(ROOT, 'templates'), path.join(OUTPUT_DIR, 'templates'));

  // public (images, icons)
  copyDir(
    path.join(ROOT, 'apps/bridge-server/public'),
    path.join(OUTPUT_DIR, 'apps/bridge-server/public')
  );

  // 6. 创建 README
  console.log('\n📝 创建 README.md...');
  const readme = `# km-figma2code

将 Figma 设计稿转换为 HTML/CSS 代码的工具。

## 使用方法

### 1. 启动服务

\`\`\`bash
node index.js
\`\`\`

服务启动后访问: http://localhost:7788/

### 2. 安装 Figma 插件

1. 打开 Figma
2. 右键 → Plugins → Development → Import plugin from manifest
3. 选择根目录的 \`manifest.json\`

### 3. 使用

1. 在 Figma 中打开设计稿
2. 右键 → Plugins → Development → Brige
3. 选中任意图层，预览界面会自动更新

## 系统要求

- Node.js 18+
`;
  fs.writeFileSync(path.join(OUTPUT_DIR, 'README.md'), readme);

  // 7. 创建 output 目录结构
  console.log('\n📂 创建 output 目录结构...');
  fs.mkdirSync(path.join(OUTPUT_DIR, 'output/html-code'), { recursive: true });
  fs.mkdirSync(path.join(OUTPUT_DIR, 'output/react-code/src/generated'), { recursive: true });
  fs.mkdirSync(path.join(OUTPUT_DIR, 'output/react-code/src/optimized'), { recursive: true });
  fs.mkdirSync(path.join(OUTPUT_DIR, 'archives'), { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'archives/.gitkeep'), '');
  fs.mkdirSync(path.join(OUTPUT_DIR, '.claude/skills'), { recursive: true });
  
  // Copy skills recursively
  console.log('\n📂 复制 skills...');
  const skillsSourceDir = path.join(ROOT, '.claude/skills');
  const skillsDestDir = path.join(OUTPUT_DIR, '.claude/skills');
  if (fs.existsSync(skillsSourceDir)) {
    if (typeof fs.cpSync === 'function') {
        fs.cpSync(skillsSourceDir, skillsDestDir, { recursive: true, force: true });
    } else {
        // Fallback for older nodes if strictly needed, but Node 16+ has cpSync
        // Simple recursive copy fallback omitted for brevity assuming modern env or reuse previous util
         // Using the cpSync as this environment generally has it or use execSync
         require('child_process').execSync(`cp -r "${skillsSourceDir}/" "${skillsDestDir}"`);
    }
  }

  fs.mkdirSync(path.join(OUTPUT_DIR, 'temp/images'), { recursive: true });
  fs.mkdirSync(path.join(OUTPUT_DIR, 'temp/svgs'), { recursive: true });
  fs.mkdirSync(path.join(OUTPUT_DIR, 'temp/preview'), { recursive: true });

  // 8. 打包为 zip
  console.log('\n📦 创建 zip 包...');
  const zipPath = path.join(DIST_DIR, 'km-figma2code-dist.zip');
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }
  execSync(`cd "${DIST_DIR}" && zip -r km-figma2code-dist.zip km-figma2code`, { stdio: 'inherit' });

  // 9. 解压覆盖 (确保 dist 目录内容与 zip 一致)
  console.log('\n🔄 自动解压覆盖...');
  if (fs.existsSync(OUTPUT_DIR)) {
    fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  }
  execSync(`cd "${DIST_DIR}" && unzip -o km-figma2code-dist.zip`, { stdio: 'inherit' });

  console.log('\n✅ 打包完成!');
  console.log(`   输出: ${zipPath}`);
  console.log(`   大小: ${(fs.statSync(zipPath).size / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   解压目录: ${OUTPUT_DIR}`);
}

main().catch((err) => {
  console.error('打包失败:', err);
  process.exit(1);
});
