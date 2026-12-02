import 'dotenv/config';
import { AtpAgent } from '@atproto/api';
import { validateAndGetEnv } from './src/config/env.ts';
import { BLUESKY_SERVICE_URL } from './src/config/constants.ts';
import { logger } from '@github-actions/shared/logger';
import { AuthError } from '@github-actions/shared/errors';
import { FetchAndNotifyUseCase } from './src/application/usecases/index.ts';
import {
  ContentRepository,
  FeedRepository,
  ImageRepository,
  NotificationRepository,
  SummaryService,
} from './src/infrastructure/repositories/index.ts';

/**
 * Blueskyエージェントの初期化とログイン
 */
async function initializeBlueskyAgent(identifier: string, password: string): Promise<AtpAgent> {
  try {
    const agent = new AtpAgent({ service: BLUESKY_SERVICE_URL });
    await agent.login({ identifier, password });
    logger.info('Successfully logged in to Bluesky');
    return agent;
  } catch (error) {
    throw new AuthError('Bluesky', error instanceof Error ? error : undefined);
  }
}

/**
 * メイン処理
 */
async function main(): Promise<void> {
  // 環境変数の検証
  const env = validateAndGetEnv();

  // Blueskyにログイン
  const agent = await initializeBlueskyAgent(env.BLUESKY_IDENTIFIER, env.BLUESKY_PASSWORD);

  // リポジトリの初期化（DI）
  const feedRepo = new FeedRepository();
  const contentRepo = new ContentRepository();
  const summaryService = new SummaryService(env.GOOGLE_AI_API_KEY, env.GEMINI_MODEL);
  const notificationRepo = new NotificationRepository();
  const imageRepo = new ImageRepository();

  // ユースケースの実行
  const useCase = new FetchAndNotifyUseCase(feedRepo, contentRepo, summaryService, notificationRepo, imageRepo);

  await useCase.execute(env.RSS_URL, agent, env.WEBHOOK_URL);
}

// エントリーポイント
try {
  await main();
  process.exit(0);
} catch (e) {
  // エラーが発生したらログを出力して終了
  logger.error('Error occurred', e);
  process.exit(1);
}
