/**
 * 環境変数の検証と取得
 */

import { DEFAULT_GEMINI_MODEL } from '@github-actions/shared/summary-prompt';

export interface EnvConfig {
  BLUESKY_IDENTIFIER: string;
  BLUESKY_PASSWORD: string;
  GOOGLE_AI_API_KEY: string;
  GEMINI_MODEL: string;
  RSS_URL: string;
  WEBHOOK_URL?: string;
}

/**
 * 必須の環境変数を検証し、取得する
 * @throws {Error} 必須の環境変数が不足している場合
 */
export function validateAndGetEnv(): EnvConfig {
  const requiredEnvVars = ['BLUESKY_IDENTIFIER', 'BLUESKY_PASSWORD', 'GOOGLE_AI_API_KEY', 'RSS_URL'];

  const missingVars: string[] = [];

  for (const varName of requiredEnvVars) {
    const value = process.env[varName];
    if (!value || value.trim() === '') {
      missingVars.push(varName);
    }
  }

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(', ')}\n` +
        'Please set these variables in your .env file or environment.',
    );
  }

  return {
    BLUESKY_IDENTIFIER: process.env['BLUESKY_IDENTIFIER']!,
    BLUESKY_PASSWORD: process.env['BLUESKY_PASSWORD']!,
    GOOGLE_AI_API_KEY: process.env['GOOGLE_AI_API_KEY']!,
    GEMINI_MODEL: process.env['GEMINI_MODEL'] || DEFAULT_GEMINI_MODEL,
    RSS_URL: process.env['RSS_URL']!,
    WEBHOOK_URL: process.env['WEBHOOK_URL'],
  };
}
