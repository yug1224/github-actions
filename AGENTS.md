# AGENTS Guidelines for This Repository

個人用 GitHub Actions モノレポ。共有パッケージ 1 つと 3 つの notifier パッケージを pnpm workspace で管理する。

## Dev environment tips

- 初回セットアップ（mise）: `mise trust && mise install && pnpm install`
- 初回セットアップ（mise なし）: `pnpm install`
- `.node-version`: Node 26 の正本（mise / CI が参照）
- `packageManager`: pnpm 11.9.0（`.mise.toml` と同期）
- サブプロジェクトへ移動して作業するか、ルートから `pnpm --filter <package-name>` で実行する

## Packages

| ディレクトリ             | パッケージ名             | 説明                                                                |
| ------------------------ | ------------------------ | ------------------------------------------------------------------- |
| `packages/shared/`       | `@github-actions/shared` | 共通ユーティリティ・要約プロンプト基盤                              |
| `github-star-notifier/`  | `github-star-notifier`   | GitHub スター RSS を要約して Bluesky / Webhook に通知               |
| `rss-feed-notifier/`     | `rss-feed-notifier`      | RSS フィード新着を Bluesky に通知                                   |
| `link-insight-notifier/` | `link-insight-notifier`  | 任意 URL（記事 / PDF / YouTube）を要約して Bluesky / Webhook に投稿 |

各パッケージの起動方法・環境変数・責務は配下の `AGENTS.md` を参照。

## Commands

| コマンド                              | 用途                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm run lint:check`                 | Oxlint（全体）                                                             |
| `pnpm run lint:fix`                   | Oxlint 自動修正（全体）                                                    |
| `pnpm run fmt:check`                  | Oxfmt チェック（全体）                                                     |
| `pnpm run fmt:fix`                    | Oxfmt 自動修正（全体）                                                     |
| `pnpm run type:check`                 | 型チェック（全体）                                                         |
| `pnpm run deps:check`                 | `vite-plus` / `vite-plus-core` / `overrides.vite` バージョン整合性チェック |
| `pnpm run smoke`                      | `runnerImport` 起動・`@github-actions/shared` 解決の smoke test            |
| `pnpm run test`                       | Vitest（全 4 プロジェクト）                                                |
| `pnpm run test:shared`                | `packages/shared` のみテスト                                               |
| `pnpm run test:github-star-notifier`  | `github-star-notifier` のみテスト                                          |
| `pnpm run test:rss-feed-notifier`     | `rss-feed-notifier` のみテスト                                             |
| `pnpm run test:link-insight-notifier` | `link-insight-notifier` のみテスト                                         |

## Testing instructions

- CI 定義: `.github/workflows/ci.yml`（`fmt` / `lint` / `type` / `test` / `deps` / `smoke` の 6 並列 job）
- コミット前: lefthook pre-commit が `lint:fix` → `fmt:fix`（自動修正・再ステージ）と各種チェック（`type:check` / `deps:check` / `test` / `smoke`）を実行
- マージ前に `pnpm run fmt:check && pnpm run lint:check && pnpm run type:check && pnpm run deps:check && pnpm run test && pnpm run smoke` を通すこと
- 単体テストの絞り込み: `pnpm exec vp test --project <project-name> -t "<test name>"`

## Rules & Architecture

- ルール正本: `.agents/rules/`（`development-basic.md`, `monorepo.md`, `git-conventions.md`）
- DDD レイヤーアーキテクチャに従う: `github-star-notifier`, `rss-feed-notifier`
- フラット構成を維持する: `link-insight-notifier`
- 共有ユーティリティ・要約プロンプト基盤: `packages/shared`（`@github-actions/shared`）
