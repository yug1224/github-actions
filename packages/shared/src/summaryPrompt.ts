/**
 * 共通要約プロンプトビルダーおよびフォーマット検証
 *
 * github-star-notifier と link-insight-notifier で共通の要約ルール・
 * プロンプト構築・ルールベース検証を提供する。
 */

export type SummaryContentType = 'repository' | 'article' | 'pdf' | 'youtube';

export const DEFAULT_GEMINI_MODEL = 'gemini-flash-lite-latest';
export const DEFAULT_GEMINI_API_VERSION = 'v1beta';

export const SUMMARY_RULES = {
  MAX_LENGTH: 130,
  LINE_COUNT: 2,
  MAX_VALIDATION_RETRIES: 3,
  MAX_CONTEXT_CHARS: 6000,
} as const;

export interface SummaryValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface BuildSummarySystemPromptOptions {
  contentType?: SummaryContentType;
  feedback?: string;
}

export interface BuildSummaryUserMessageOptions {
  contentType?: SummaryContentType;
  url?: string;
  textContent?: string;
}

const CONTENT_TYPE_GUIDANCE: Record<SummaryContentType, string> = {
  repository:
    'GitHub リポジトリが解決する課題・特徴を 1 行目で具体的に伝え、2 行目でどんな開発場面で役立ちそうか・試したくなるポイントを添える。',
  article: '記事の主題や一番の学びを 1 行目で具体的に伝え、2 行目で実務や学習で活かせそうなポイントを添える。',
  pdf: '資料・スライドの主題と結論を 1 行目で具体的に伝え、2 行目で参考になる場面やポイントを添える。',
  youtube: '動画のテーマと一番の見どころを 1 行目で具体的に伝え、2 行目で観る価値や活かせる場面を添える。',
};

const CONTENT_TYPE_USER_PREFIX: Record<SummaryContentType, string> = {
  repository: '以下の技術リポジトリについて要約してください。',
  article: '以下の記事について要約してください。',
  pdf: '添付した PDF 資料について要約してください。',
  youtube: '添付した YouTube 動画について要約してください。',
};

/**
 * 要約生成用のシステムプロンプトを構築する
 */
export function buildSummarySystemPrompt(options: BuildSummarySystemPromptOptions = {}): string {
  const { contentType = 'repository', feedback } = options;
  const maxLength = SUMMARY_RULES.MAX_LENGTH;
  const guidance = CONTENT_TYPE_GUIDANCE[contentType];

  let prompt = `# Role
あなたは技術記事・リポジトリ・資料の核心を捉え、SNS でひと目で理解できる短い紹介文を書くエキスパートです。

# Task
与えられた対象について、わかりやすく読みやすい日本語の要約コメントを作成してください。
${guidance}

## 構成と文字数のルール（必須）
- 必ず **2 行構成**（1 行目と 2 行目の間に改行を 1 つ入れる）
  - 1 行目: 何をするものか・何が新しいのかを具体的に書く（抽象的な言い換えを避け、対象技術や用途が伝わる言葉を使う）
  - 2 行目: どんな場面で役立つか、使ってみたくなるポイントや軽い所感を書く
- 文字数: 改行を含めて全体で **${maxLength} 文字以内**
- 読点（、）: 読みやすさのために自然な位置で使ってよい
- 句点（。）: 使用しない（文末に「。」を付けない）

## 文体のガイドライン
- 硬すぎず砕けすぎない自然な口語（「です・ます」調は使わない）
- 「〜らしい」「〜っぽい」「〜かも」のような伝聞・推測表現を無理に繰り返さず、内容がすっと伝わる自然な表現を使い分ける
- 前置き（「要約すると」など）、見出し、箇条書き記号（- / ・）、全体のカギカッコ、ハッシュタグは出力しない

## 良い出力例
astral-sh/ruff:
Rust 製の超高速 Python リンター兼フォーマッターで、Flake8 や Black の置き換えになるツール
CI の待ち時間を一気に削れそうで良さそう

denoland/deno:
Node.js の反省を活かした権限管理と TypeScript 標準対応が特徴の JS ランタイム
設定ファイルなしでスクリプトをすぐ動かせるのが便利そう

takaishi/tftargets:
Git の変更差分から実行すべき Terraform ディレクトリだけを自動で特定する CLI
大規模構成の CI/CD を軽くしたいときに重宝しそう

## 避けるべき出力例
- 抽象的すぎる: 「開発を便利にする新しいツールらしい / いろいろ使えそうかも」
- 句点や装飾あり: 「・高速なツールです。CI が速くなります。」

## 出力前のセルフチェック
- 改行で区切られた 2 行になっているか
- 全体で ${maxLength} 文字以内か
- 句点（。）や箇条書き記号、前置きを含んでいないか
- 初めて見る人にも何の技術・内容かが具体的に伝わるか
最終的な要約文のみを出力してください。`;

  if (feedback) {
    prompt += `\n\n# 修正指示\n前回の出力に以下の問題がありました。必ず修正して出力してください:\n${feedback}`;
  }

  return prompt;
}

/**
 * 要約生成用のユーザーメッセージを構築する
 *
 * URL と抽出本文の両方がある場合は、抽出本文を先頭 MAX_CONTEXT_CHARS 文字に収めて補助情報として併記する。
 */
export function buildSummaryUserMessage(options: BuildSummaryUserMessageOptions): string {
  const { contentType = 'repository', url, textContent } = options;
  const trimmedUrl = url?.trim();
  const trimmedText = textContent?.trim();
  const prefix = CONTENT_TYPE_USER_PREFIX[contentType];

  const sections: string[] = [prefix];

  if (trimmedUrl) {
    sections.push(`URL:\n${trimmedUrl}`);
  }

  if (trimmedText) {
    const clippedText =
      trimmedText.length > SUMMARY_RULES.MAX_CONTEXT_CHARS
        ? `${trimmedText.slice(0, SUMMARY_RULES.MAX_CONTEXT_CHARS)}...`
        : trimmedText;
    sections.push(`本文抜粋:\n${clippedText}`);
  }

  return sections.join('\n\n');
}

/**
 * ルールベースで要約テキストのフォーマットを検証する
 */
export function validateSummaryFormat(text: string): SummaryValidationResult {
  const errors: string[] = [];
  const trimmed = text.trim();

  if (trimmed === '') {
    return {
      isValid: false,
      errors: ['要約文が空です'],
    };
  }

  const rawLines = trimmed.split('\n');
  if (rawLines.some((line) => line.trim() === '')) {
    errors.push('1行目と2行目の間に空行を入れないでください');
  }

  const lines = rawLines.map((line) => line.trim()).filter((line) => line !== '');

  if (lines.length !== SUMMARY_RULES.LINE_COUNT) {
    errors.push(`${SUMMARY_RULES.LINE_COUNT}行構成である必要があります（現在: ${lines.length}行）`);
  }

  if (/。/.test(trimmed)) {
    errors.push('句点（。）は使用しないでください');
  }

  if (lines.some((line) => /^[-*・•]\s*/.test(line))) {
    errors.push('箇条書き記号は使用しないでください');
  }

  if (/^(要約|まとめ)[:：]/.test(trimmed)) {
    errors.push('「要約:」などの前置きは含めないでください');
  }

  const segmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' });
  const charCount = [...segmenter.segment(trimmed)].length;
  if (charCount > SUMMARY_RULES.MAX_LENGTH) {
    errors.push(`${SUMMARY_RULES.MAX_LENGTH}文字以内である必要があります（現在: ${charCount}文字）`);
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
