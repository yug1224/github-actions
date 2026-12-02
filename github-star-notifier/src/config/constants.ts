/**
 * アプリケーション全体で使用する定数定義
 */

export { SUMMARY_RULES } from '@github-actions/shared/summary-prompt';

// Bluesky関連
export const BLUESKY_SERVICE_URL = 'https://bsky.social';

// 投稿設定
/** 1回の実行で投稿処理に使う時間予算（ミリ秒）。ジョブ timeout 15分に対しセットアップ・in-flight 余裕を確保 */
export const PROCESSING_TIME_BUDGET_MS = 10 * 60 * 1000;
export const MAX_FEED_ITEMS = 20;

// 画像設定
export const IMAGE_CONFIG = {
  MAX_WIDTH: 2000,
  MAX_HEIGHT: 2000,
  MAX_BYTE_LENGTH: 976.56 * 1000,
  MIME_TYPE: 'image/avif',
} as const;

// リトライ設定
export const RETRY_CONFIG = {
  SUMMARY_MAX_RETRIES: 5,
  IMAGE_UPLOAD_MAX_RETRIES: 3,
  IMAGE_FETCH_MAX_RETRIES: 5,
  IMAGE_UPLOAD_TIMEOUT_MS: 10000,
} as const;

// Gemini AI設定
export const GEMINI_CONFIG = {
  TEMPERATURE: 0.7,
  TOP_P: 0.95,
  TOP_K: 64,
  MAX_OUTPUT_TOKENS: 8192,
  RESPONSE_MIME_TYPE: 'text/plain',
} as const;

// User Agent
export const USER_AGENT = {
  OGP_FETCH: 'Twitterbot',
} as const;

// 正規表現パターン
export const PATTERNS = {
  STARRED_FILTER: /starred/,
} as const;
