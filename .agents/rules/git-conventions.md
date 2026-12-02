# Git 運用規約

## ブランチ名

- 英字小文字の `type/description` 形式で命名する（単語区切りはハイフン `-`）
- `type` は Conventional Commits（`feat` / `fix` / `docs` / `style` / `refactor` / `perf` / `test` / `chore`）を使う
- 例: `feat/improve-summary-prompt`, `chore/update-dependencies`

## コミットメッセージ

- 日本語 + Conventional Commits 形式で記述する
- 1 行目は `type: 変更要約`（50 文字以内）、空行のあとに主な変更点を箇条書きで記述する
