// 调试：排查为什么基础样式没有转换
import { cssToTailwindClasses } from './packages/bridge-pipeline/src/utils/tailwind-mapper';

async function debug() {
  // 模拟实际 output 中的样式
  const testCss = 'position:absolute;left:32px;top:96px;height:533px';

  console.log('=== 调试 CSS 转换 ===');
  console.log('输入 CSS:', testCss);
  console.log('');

  // 测试 conservative 策略
  const conservative = await cssToTailwindClasses(testCss, 'conservative');
  console.log('Conservative 策略:');
  console.log('  类名:', JSON.stringify(conservative.classNames));
  console.log('  残留 CSS:', conservative.remainingCss);
  console.log('');

  // 测试 aggressive 策略
  const aggressive = await cssToTailwindClasses(testCss, 'aggressive');
  console.log('Aggressive 策略:');
  console.log('  类名:', JSON.stringify(aggressive.classNames));
  console.log('  残留 CSS:', aggressive.remainingCss);
  console.log('');

  // 单独测试每个属性
  console.log('=== 单独测试每个属性 ===');
  const props = [
    'position:absolute',
    'left:32px',
    'top:96px',
    'height:533px'
  ];

  for (const prop of props) {
    const result = await cssToTailwindClasses(prop, 'aggressive');
    console.log(`${prop}`);
    console.log(`  类名: ${JSON.stringify(result.classNames)}`);
    console.log(`  残留: ${result.remainingCss || '(无)'}`);
  }
}

debug().catch(console.error);
