/**
 * Gemini 要約生成クライアント（link-insight-notifier 共通）
 *
 * テキスト記事・PDF・YouTube 動画の要約生成とルールベース検証を共通化する。
 */

import { GoogleGenAI, type ContentListUnion } from '@google/genai';
import { logger } from '@github-actions/shared/logger';
import { isRetryableApiError, retry } from '@github-actions/shared/retry';
import {
  buildSummarySystemPrompt,
  buildSummaryUserMessage,
  DEFAULT_GEMINI_API_VERSION,
  DEFAULT_GEMINI_MODEL,
  SUMMARY_RULES,
  validateSummaryFormat,
  type SummaryContentType,
} from '@github-actions/shared/summary-prompt';

const API_MAX_RETRIES = 5;
const FILE_POLL_INTERVAL_MS = 10_000;
const FILE_POLL_MAX_ATTEMPTS = 30;

const GEMINI_GENERATION_CONFIG = {
  temperature: 0.7,
  topP: 0.95,
  topK: 64,
  maxOutputTokens: 8192,
  responseMimeType: 'text/plain',
} as const;

export interface SummaryGenerationClient {
  generateText(contents: ContentListUnion, systemInstruction: string): Promise<string>;
}

function getModelName(): string {
  return process.env['GEMINI_MODEL'] || DEFAULT_GEMINI_MODEL;
}

function createDefaultClient(): { ai: GoogleGenAI; client: SummaryGenerationClient } {
  const apiKey = process.env['GOOGLE_AI_API_KEY'] || '';
  const ai = new GoogleGenAI({ apiKey, apiVersion: DEFAULT_GEMINI_API_VERSION });
  const model = getModelName();

  const client: SummaryGenerationClient = {
    async generateText(contents: ContentListUnion, systemInstruction: string): Promise<string> {
      const result = await ai.models.generateContent({
        model,
        contents,
        config: {
          ...GEMINI_GENERATION_CONFIG,
          systemInstruction,
        },
      });
      return (result.text || '').trim();
    },
  };

  return { ai, client };
}

/**
 * ルールベース検証・フィードバック再生成付きで要約を生成する
 */
export async function generateValidatedSummary(params: {
  contentType: SummaryContentType;
  contents: ContentListUnion;
  client?: SummaryGenerationClient;
}): Promise<string> {
  const { contentType, contents } = params;
  const client = params.client ?? createDefaultClient().client;

  let feedback: string | undefined;
  let lastSummary = '';

  for (let attempt = 1; attempt <= SUMMARY_RULES.MAX_VALIDATION_RETRIES; attempt++) {
    const systemPrompt = buildSummarySystemPrompt({ contentType, feedback });
    const summaryText = await retry(() => client.generateText(contents, systemPrompt), {
      maxRetries: API_MAX_RETRIES,
      shouldRetry: isRetryableApiError,
      onRetry: (error, retryAttempt) => {
        logger.warn('要約生成をリトライします（API エラー）', {
          contentType,
          attempt,
          retryAttempt,
          error: String(error),
        });
      },
    });

    if (!summaryText) {
      logger.warn('AI が空の応答を返却しました', { contentType, attempt });
      return lastSummary;
    }

    lastSummary = summaryText;

    const validation = validateSummaryFormat(summaryText);
    if (validation.isValid) {
      logger.info('要約生成に成功しました', { contentType, attempt, length: summaryText.length });
      return summaryText;
    }

    logger.warn('要約のフォーマット検証に失敗したため再生成します', {
      contentType,
      attempt,
      errors: validation.errors,
    });
    feedback = validation.errors.join('\n');
  }

  logger.warn('最大検証リトライ回数に到達したため最後の結果を返却します', { contentType });
  return lastSummary;
}

/**
 * テキスト記事から要約を生成する
 */
export async function generateArticleSummary(textContent: string, client?: SummaryGenerationClient): Promise<string> {
  if (!textContent || textContent.trim() === '') {
    logger.warn('入力テキストが空のため要約をスキップします');
    return '';
  }

  const userMessage = buildSummaryUserMessage({
    contentType: 'article',
    textContent,
  });

  return await generateValidatedSummary({
    contentType: 'article',
    contents: [{ role: 'user', parts: [{ text: userMessage }] }],
    client,
  });
}

/**
 * YouTube URL から要約を生成する
 */
export async function generateYouTubeSummary(url: string, client?: SummaryGenerationClient): Promise<string> {
  if (!url || url.trim() === '') {
    logger.warn('YouTube URL が空のため要約をスキップします');
    return '';
  }

  const userMessage = buildSummaryUserMessage({
    contentType: 'youtube',
    url,
  });

  return await generateValidatedSummary({
    contentType: 'youtube',
    contents: [
      {
        role: 'user',
        parts: [
          {
            fileData: {
              mimeType: 'video/*',
              fileUri: url,
            },
          },
          { text: userMessage },
        ],
      },
    ],
    client,
  });
}

/**
 * PDF ファイルから要約を生成する
 */
export async function generatePdfSummary(pdfPath: string): Promise<string> {
  const { ai, client } = createDefaultClient();

  const uploaded = await retry(
    () =>
      ai.files.upload({
        file: pdfPath,
        config: {
          mimeType: 'application/pdf',
          displayName: pdfPath,
        },
      }),
    {
      maxRetries: API_MAX_RETRIES,
      shouldRetry: isRetryableApiError,
      onRetry: (error, retryAttempt) => {
        logger.warn('PDF アップロードをリトライします', { pdfPath, retryAttempt, error: String(error) });
      },
    },
  );

  const fileName = uploaded.name;
  if (!fileName) {
    throw new Error(`PDF ファイルのアップロードに失敗しました: ${pdfPath}`);
  }

  logger.info('PDF ファイルをアップロードしました', { pdfPath, fileName });

  try {
    let latest = uploaded;
    let pollAttempt = 0;

    while (latest.state === 'PROCESSING') {
      pollAttempt++;
      if (pollAttempt > FILE_POLL_MAX_ATTEMPTS) {
        throw new Error(`PDF ファイルの処理がタイムアウトしました: ${fileName}`);
      }
      await new Promise((resolve) => setTimeout(resolve, FILE_POLL_INTERVAL_MS));
      latest = await retry(() => ai.files.get({ name: fileName }), {
        maxRetries: API_MAX_RETRIES,
        shouldRetry: isRetryableApiError,
        onRetry: (error, retryAttempt) => {
          logger.warn('PDF 状態確認をリトライします', { fileName, retryAttempt, error: String(error) });
        },
      });
    }

    const fileUri = latest.uri ?? uploaded.uri;
    if (latest.state !== 'ACTIVE' || !fileUri) {
      throw new Error(`PDF ファイルの処理に失敗しました: ${fileName} (state=${String(latest.state)})`);
    }

    const userMessage = buildSummaryUserMessage({ contentType: 'pdf' });

    return await generateValidatedSummary({
      contentType: 'pdf',
      contents: [
        {
          role: 'user',
          parts: [
            {
              fileData: {
                mimeType: latest.mimeType || uploaded.mimeType || 'application/pdf',
                fileUri,
              },
            },
            { text: userMessage },
          ],
        },
      ],
      client,
    });
  } finally {
    try {
      await ai.files.delete({ name: fileName });
    } catch (cleanupError) {
      logger.warn('アップロード済み PDF の削除に失敗しました', {
        fileName,
        error: String(cleanupError),
      });
    }
  }
}
