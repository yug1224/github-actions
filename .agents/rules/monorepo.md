# モノレポ開発ルール

## Workspace 構成

pnpm workspace で以下の 4 パッケージを管理する。

| パッケージ              | パッケージ名             | Vitest project 名       |
| ----------------------- | ------------------------ | ----------------------- |
| `packages/shared`       | `@github-actions/shared` | `shared`                |
| `github-star-notifier`  | `github-star-notifier`   | `github-star-notifier`  |
| `rss-feed-notifier`     | `rss-feed-notifier`      | `rss-feed-notifier`     |
| `link-insight-notifier` | `link-insight-notifier`  | `link-insight-notifier` |

- `packages/shared` はビルド不要の `.ts` 直接 `exports` で提供し、Vite+ Module Runner（`scripts/run-module-runner.mjs`）および Vitest からそのまま解決する
- ツールチェーン更新時（特に `vite-plus`）は `pnpm-workspace.yaml` の `overrides.vite` とルート `package.json` の `@voidzero-dev/vite-plus-core` を一致させ、`pnpm run deps:check && pnpm run smoke` で整合性と起動を確認する

## 検証コマンド

- 全体検証: `pnpm run fmt:check && pnpm run lint:check && pnpm run type:check && pnpm run deps:check && pnpm run test && pnpm run smoke`
- 個別テスト: `pnpm run test:shared` / `pnpm run test:github-star-notifier` / `pnpm run test:rss-feed-notifier` / `pnpm run test:link-insight-notifier`

## Git hooks（lefthook）

- `pre-commit` でステージ済みファイルに `lint:fix` → `fmt:fix`（再ステージ）を実行し、続いて `type:check` / `deps:check` / `test` / `smoke` を実行する
