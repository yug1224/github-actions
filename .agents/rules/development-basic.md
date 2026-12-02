# 開発基本ルール

## 基本方針

- 実行コマンド・テスト手順の正本はルートの `AGENTS.md`（各パッケージ固有の事項は配下の `AGENTS.md`）
- コードコメント・ドキュメント・コミットメッセージは日本語で記述する
- `github-star-notifier` / `rss-feed-notifier` は DDD レイヤーアーキテクチャに従う
- `link-insight-notifier` はフラット構成を維持し、無理にレイヤー分割しない
- 複数パッケージで共通する純粋ユーティリティ・要約プロンプト基盤は `packages/shared`（`@github-actions/shared`）に集約する

## DDD レイヤー依存ルール（DDD 採用パッケージ）

- `domain/`: どの層にも依存しない純粋なビジネスロジック（Entity / Value Object / Repository Interface）
- `application/`: `domain/` に依存し、ユースケースやフォーマッタを実装する（`infrastructure/` への直接依存は禁止）
- `infrastructure/`: `domain/`・`application/` のインターフェースを実装し、外部 API・リトライ・タイムアウトを集約する

## コード品質とセキュリティ

- 関数は単一責任とし、型を明示して `any` を避ける
- 機密情報（API キー・アプリパスワード）は環境変数で管理し、ログに出力しない
- 外部通信にはタイムアウトやリトライを設定する（`@github-actions/shared/retry`・`@github-actions/shared/abortable` を利用）
- Bluesky クライアントは `AtpAgent` を使用する（`BskyAgent` は使わない）
- Gemini API は `@google/genai` を使用する（旧 `@google/generative-ai` は使わない）

## ツールとテスト

- フォーマット / Lint / 型チェック / テストは Vite+（`vp`）と Vitest を使用する
- マージ前にルートで `pnpm run fmt:check && pnpm run lint:check && pnpm run type:check && pnpm run deps:check && pnpm run test && pnpm run smoke` を通す
