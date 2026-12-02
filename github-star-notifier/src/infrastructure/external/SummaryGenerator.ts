/**
 * AI 要約生成クラス
 *
 * Google Gemini を使用して技術リポジトリの要約を生成する。
 * 共通のルールベース検証を行い、不合格の場合はフィードバック付きで再生成する。
 */

import { GoogleGenAI } from '@google/genai';
import { logger } from '@github-actions/shared/logger';
import { isRetryableApiError, retry } from '@github-actions/shared/retry';
import {
  buildSummarySystemPrompt,
  buildSummaryUserMessage,
  DEFAULT_GEMINI_API_VERSION,
  SUMMARY_RULES,
  validateSummaryFormat,
} from '@github-actions/shared/summary-prompt';
import { GEMINI_CONFIG, RETRY_CONFIG } from '../../config/constants.ts';
import { Summary } from '../../domain/models/index.ts';

export class SummaryGenerator {
  private readonly ai: GoogleGenAI;
  private readonly modelName: string;

  constructor(apiKey: string, modelName: string) {
    this.ai = new GoogleGenAI({ apiKey, apiVersion: DEFAULT_GEMINI_API_VERSION });
    this.modelName = modelName;
  }

  /**
   * テキストコンテンツと URL から要約を生成する（ルールベース検証付き）
   */
  async generate(textContent: string, url?: string): Promise<Summary | null> {
    if (!textContent || textContent.trim() === '') {
      logger.warn('入力テキストが空のため要約をスキップ');
      return null;
    }

    const userMessage = buildSummaryUserMessage({
      contentType: 'repository',
      url,
      textContent,
    });
    const responseText = await this.generateWithValidation(userMessage, url);

    if (!responseText || responseText.trim() === '') {
      logger.warn('AIが空の応答を返却');
      return null;
    }

    try {
      return Summary.createForBluesky(responseText);
    } catch (error) {
      logger.error('Summary Value Objectの生成に失敗', error, { responseText });
      return null;
    }
  }

  private async generateWithValidation(userMessage: string, url?: string): Promise<string> {
    let feedback: string | undefined;
    let lastSummary = '';

    for (let attempt = 1; attempt <= SUMMARY_RULES.MAX_VALIDATION_RETRIES; attempt++) {
      logger.info('サマリー生成中', {
        attempt,
        url,
        hasFeedback: !!feedback,
      });

      const summaryText = await retry(() => this.generateSummaryText(userMessage, feedback), {
        maxRetries: RETRY_CONFIG.SUMMARY_MAX_RETRIES,
        shouldRetry: isRetryableApiError,
        onRetry: (error, retryAttempt) => {
          logger.warn('サマリー生成をリトライ（APIエラー）', {
            attempt,
            retryAttempt,
            error: String(error),
            url,
          });
        },
      });

      logger.info('サマリー生成完了', {
        attempt,
        url,
        length: summaryText.length,
      });
      logger.debug('生成されたサマリー', { summaryText });

      if (!summaryText || summaryText.trim() === '') {
        logger.warn('AIが空の応答を返却');
        return lastSummary;
      }

      lastSummary = summaryText;

      const ruleValidation = validateSummaryFormat(summaryText);
      if (!ruleValidation.isValid) {
        logger.warn('ルールベース検証に失敗', {
          attempt,
          errors: ruleValidation.errors,
          url,
        });
        feedback = ruleValidation.errors.join('\n');
        continue;
      }

      logger.info('ルールベース検証に合格', { attempt, url });
      return summaryText;
    }

    logger.warn('最大検証リトライ回数に到達、最後の結果を返却', { url });
    return lastSummary;
  }

  private async generateSummaryText(userMessage: string, previousFeedback?: string): Promise<string> {
    const tools = [{ urlContext: {} }, { googleSearch: {} }];

    const config = {
      temperature: GEMINI_CONFIG.TEMPERATURE,
      topP: GEMINI_CONFIG.TOP_P,
      topK: GEMINI_CONFIG.TOP_K,
      maxOutputTokens: GEMINI_CONFIG.MAX_OUTPUT_TOKENS,
      responseMimeType: GEMINI_CONFIG.RESPONSE_MIME_TYPE,
      tools,
      systemInstruction: [
        { text: buildSummarySystemPrompt({ contentType: 'repository', feedback: previousFeedback }) },
      ],
    };

    const contents = [{ role: 'user' as const, parts: [{ text: userMessage }] }];

    const result = await this.ai.models.generateContent({
      model: this.modelName,
      config,
      contents,
    });

    return (result.text || '').trim();
  }
}
