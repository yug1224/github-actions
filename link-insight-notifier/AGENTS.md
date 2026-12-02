# Link Insight Notifier

任意 URL を Gemini で要約し、Bluesky と Webhook（X 投稿用）に通知する。

## Dev environment tips

- モノレポルートで `mise install && pnpm install` 済みであること
- PDF 生成を使う場合は事前に `pnpm --filter link-insight-notifier exec playwright-core install chromium` を実行する
- このディレクトリで `.env` を作成する
- **DDD 未採用**: `src/` 直下のフラット構成を維持し、無理にレイヤー分割しない
- 共通ユーティリティと要約プロンプト基盤は `@github-actions/shared`、Gemini SDK は `@google/genai` を使用する

## 実行

```bash
dotenvx run -- pnpm start
```

`LINK` 環境変数に対象 URL を指定する（GitHub Actions から渡される想定）。

## 環境変数

| 変数                 | 必須   | 説明                                  |
| -------------------- | ------ | ------------------------------------- |
| `LINK`               | はい   | 要約・投稿対象の URL                  |
| `BLUESKY_IDENTIFIER` | はい   | Bluesky ハンドル                      |
| `BLUESKY_PASSWORD`   | はい   | Bluesky アプリパスワード              |
| `GOOGLE_AI_API_KEY`  | はい   | Google Gemini API キー（要約生成）    |
| `GEMINI_MODEL`       | いいえ | デフォルト `gemini-flash-lite-latest` |
| `WEBHOOK_URL`        | いいえ | X 投稿用 Webhook URL                  |

## URL 種別による処理分岐

- YouTube URL → `createYouTubeSummary`（`src/geminiSummaryClient.ts` 経由）
- PDF / Speaker Deck / Docswell → `createPDF` → `createPDFSummary`（40MB 未満のみ）
- その他 → `extractReadableContent` → `createSummary`

## Testing instructions

```bash
pnpm run test                        # このプロジェクトの Vitest
pnpm run type:check                  # 型チェック（モノレポ全体、ルート経由）
pnpm run test:link-insight-notifier  # ルートから実行する場合
```

- マージ前はルートで `pnpm run fmt:check && pnpm run lint:check && pnpm run type:check && pnpm run deps:check && pnpm run test && pnpm run smoke` を通す
