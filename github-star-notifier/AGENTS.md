# GitHub Star Notifier

GitHub でスターしたリポジトリを RSS フィードから取得し、Gemini で要約して Bluesky と Webhook に自動投稿する。

## Dev environment tips

- モノレポルートで `mise install && pnpm install` 済みであること
- このディレクトリで `.env` を作成する
- DDD レイヤー構成（`domain/` ← `application/` ← `infrastructure/`）。画像処理も `IImageRepository` 経由で注入する
- 共通ユーティリティと要約プロンプト基盤は `@github-actions/shared` を参照する

## 実行

```bash
dotenvx run -- pnpm start
```

## 環境変数

| 変数                 | 必須   | 説明                                  |
| -------------------- | ------ | ------------------------------------- |
| `BLUESKY_IDENTIFIER` | はい   | Bluesky ハンドル                      |
| `BLUESKY_PASSWORD`   | はい   | Bluesky アプリパスワード              |
| `GOOGLE_AI_API_KEY`  | はい   | Google Gemini API キー（要約生成）    |
| `GEMINI_MODEL`       | いいえ | デフォルト `gemini-flash-lite-latest` |
| `RSS_URL`            | はい   | GitHub スター RSS の URL              |
| `WEBHOOK_URL`        | いいえ | IFTTT 等の Webhook URL                |

## Testing instructions

```bash
pnpm run test                       # このプロジェクトの Vitest
pnpm run type:check                 # 型チェック（モノレポ全体、ルート経由）
pnpm run test:github-star-notifier  # ルートから実行する場合
```

- ドメイン層およびユースケースのテストを優先して追加・更新する
- マージ前はルートで `pnpm run fmt:check && pnpm run lint:check && pnpm run type:check && pnpm run deps:check && pnpm run test && pnpm run smoke` を通す
