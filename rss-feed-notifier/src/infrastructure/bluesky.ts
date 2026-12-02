/**
 * Blueskyエージェントの初期化
 */
import { AtpAgent } from '@atproto/api';
import { BLUESKY_SERVICE_URL } from '../config/constants.ts';
import { logger } from '@github-actions/shared/logger';
import { AuthError } from '@github-actions/shared/errors';

/**
 * Blueskyエージェントを初期化してログインする
 *
 * @param identifier - Blueskyアカウント識別子
 * @param password - Blueskyパスワード
 * @returns 初期化済みのAtpAgent
 * @throws {AppError} 認証に失敗した場合
 */
export async function initializeBlueskyAgent(identifier: string, password: string): Promise<AtpAgent> {
  try {
    const agent = new AtpAgent({ service: BLUESKY_SERVICE_URL });
    await agent.login({ identifier, password });
    logger.info('Blueskyにログインしました');
    return agent;
  } catch (error) {
    throw new AuthError('Bluesky', error instanceof Error ? error : undefined);
  }
}
