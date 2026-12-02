# GitHub Actions

個人用の GitHub Actions を集めるモノレポです。

## パッケージ構成

| ディレクトリ                                      | 説明                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| [packages/shared](./packages/shared/)             | 共通ユーティリティ・要約プロンプト基盤（`@github-actions/shared`） |
| [github-star-notifier](./github-star-notifier/)   | GitHub スター RSS を要約して Bluesky / Webhook に通知              |
| [rss-feed-notifier](./rss-feed-notifier/)         | RSS フィード新着を Bluesky に通知                                  |
| [link-insight-notifier](./link-insight-notifier/) | 任意 URL を要約して Bluesky / Webhook に投稿                       |

## 必要な環境

- [mise](https://mise.jdx.dev/)（Node.js 26 / pnpm 11.9.0）
- [Vite+ `vp`](https://viteplus.dev/)（任意。`pnpm exec vp` でも可）

## セットアップ

```bash
mise trust
mise install
pnpm install
```

## 開発コマンド（ルート）

```bash
pnpm run lint:check                # Oxlint
pnpm run lint:fix                  # Oxlint 自動修正
pnpm run fmt:check                 # Oxfmt チェック
pnpm run fmt:fix                   # Oxfmt 自動修正
pnpm run type:check                # 型チェック
pnpm run deps:check                # vite-plus バージョン整合性チェック
pnpm run smoke                     # runnerImport 起動 smoke test
pnpm run test                      # Vitest（全プロジェクト）
pnpm run test:shared
pnpm run test:github-star-notifier
pnpm run test:rss-feed-notifier
pnpm run test:link-insight-notifier
```

## Git hooks（lefthook）

| フック     | コマンド                                                                | 役割                                                                       |
| ---------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| pre-commit | `lint:fix` → `fmt:fix` + `type:check` / `deps:check` / `test` / `smoke` | ステージ済みファイルの自動修正・整形と、型・依存整合・テスト・起動チェック |

## CI / GitHub Actions

CI と notifier デプロイ workflow は `pnpm/action-setup` + `actions/setup-node` で Node / pnpm をセットアップする（`setup-vp` は使用しない）。

| workflow      | 実行内容                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------ |
| CI            | `pnpm install --frozen-lockfile` → `fmt` / `lint` / `type` / `test` / `deps` / `smoke`（6 並列） |
| Notifier 各種 | `pnpm install --frozen-lockfile` → `dotenvx run -- pnpm start`                                   |

## 依存関係の自動更新（Dependabot）

[`.github/dependabot.yml`](.github/dependabot.yml) により、以下を Dependabot が監視します。

| 対象                                   | ecosystem        |
| -------------------------------------- | ---------------- |
| GitHub Actions（`.github/workflows/`） | `github-actions` |
| npm パッケージ（pnpm モノレポ）        | `npm`            |

- **スケジュール**: 毎週
- **cooldown**: 7 日（version updates のみ。セキュリティ更新 PR は猶予なし）
- **手動管理**: Node.js / pnpm（[`.mise.toml`](.mise.toml)、`packageManager`）、dotenvx（ワークフロー内 curl インストール）

## 各 Notifier の実行

各 notifier は Vite+ の [Module Runner](https://vite.dev/guide/api-environment-runtimes)（`runnerImport`）経由で TypeScript を実行します。共通ランナーは [`scripts/run-module-runner.mjs`](scripts/run-module-runner.mjs) です。

```bash
cd github-star-notifier
dotenvx run -- pnpm start
```
