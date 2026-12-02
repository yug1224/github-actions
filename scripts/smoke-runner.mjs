import { runnerImport } from '@voidzero-dev/vite-plus-core';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 本番 notifier と同じ scripts/run-module-runner.mjs の実行経路（runnerImport）で、
// 副作用のない TS モジュールと workspace 共有パッケージ（@github-actions/shared）の解決を検証する。
const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '..');
const notifierRoot = resolve(repoRoot, 'github-star-notifier');
const entry = resolve(notifierRoot, 'src/config/constants.ts');

try {
  const { module } = await runnerImport(entry, { root: notifierRoot });
  if (module.SUMMARY_RULES?.LINE_COUNT !== 2) {
    throw new Error(`予期しない結果: SUMMARY_RULES.LINE_COUNT=${String(module.SUMMARY_RULES?.LINE_COUNT)}`);
  }
  console.log('vite-plus 起動 smoke test OK: runnerImport と @github-actions/shared の解決に成功した');
} catch (error) {
  console.error('vite-plus 起動 smoke test に失敗しました:');
  console.error(error);
  process.exit(1);
}
