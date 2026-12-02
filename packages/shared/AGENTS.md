# Shared Package (`@github-actions/shared`)

モノレポ内の 3 つの notifier パッケージで共有する純粋ユーティリティおよび要約プロンプト基盤。

## Exports

- `@github-actions/shared/abortable`: AbortSignal 付き Promise 実行
- `@github-actions/shared/errors`: 共通アプリケーションエラークラス群
- `@github-actions/shared/logger`: 構造化ロガー
- `@github-actions/shared/retry`: 汎用リトライ・Exponential Backoff
- `@github-actions/shared/summary-prompt`: 共通要約プロンプトビルダー・ルール定義・フォーマット検証

## 規約

- 外部 npm パッケージへ依存しない純粋な TypeScript モジュールとして保つ
- ビルドステップを持たず、`package.json` の `exports` から `.ts` を直接公開する
- 変更時は `pnpm run test:shared && pnpm run smoke` で単体テストと `runnerImport` 解決を確認する
