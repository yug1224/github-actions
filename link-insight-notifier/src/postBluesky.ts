import { abortable } from '@github-actions/shared/abortable';
import { logger } from '@github-actions/shared/logger';
import { retry } from '@github-actions/shared/retry';
import * as AtprotoAPI from '@atproto/api';
import { AtpAgent, type BlobRef, RichText } from '@atproto/api';

const UPLOAD_MAX_RETRIES = 5;
const UPLOAD_BASE_TIMEOUT_MS = 10_000;

export default async ({
  agent,
  rt,
  title,
  link,
  description: _description,
  mimeType,
  image,
}: {
  agent: AtpAgent;
  rt: RichText;
  title: string;
  link: string;
  description: string;
  mimeType?: string;
  image?: Uint8Array;
}) => {
  const thumb: BlobRef | undefined = await (async () => {
    if (!(image instanceof Uint8Array && typeof mimeType === 'string')) return;
    logger.debug('Bluesky 画像アップロードを開始します', {
      imageByteLength: image.byteLength,
      encoding: mimeType,
    });

    let attemptIndex = 0;
    try {
      return await retry(
        async () => {
          const timeoutMs = UPLOAD_BASE_TIMEOUT_MS * (attemptIndex + 1);
          attemptIndex++;

          const controller = new AbortController();
          const timer = setTimeout(() => {
            logger.warn('画像アップロードがタイムアウトしました', { timeoutMs });
            controller.abort();
          }, timeoutMs);

          try {
            const uploadedImage = await abortable(
              agent.uploadBlob(image, {
                encoding: mimeType,
              }),
              controller.signal,
            );
            logger.info('画像アップロードに成功しました');
            return uploadedImage.data.blob;
          } finally {
            clearTimeout(timer);
          }
        },
        {
          maxRetries: UPLOAD_MAX_RETRIES,
          onRetry: (error, attempt) => {
            logger.warn('画像アップロードをリトライします', { attempt, error: String(error) });
          },
        },
      );
    } catch (error) {
      logger.error('画像アップロードに失敗したため画像なしで続行します', error);
      return;
    }
  })();

  const postObj: Partial<AtprotoAPI.AppBskyFeedPost.Record> & Omit<AtprotoAPI.AppBskyFeedPost.Record, 'createdAt'> = {
    $type: 'app.bsky.feed.post',
    text: rt.text,
    facets: rt.facets,
    embed: {
      $type: 'app.bsky.embed.external',
      external: {
        uri: link,
        title,
        description: '', // 一時的にdescriptionは空にする
        thumb,
      },
    },
    langs: ['ja'],
  };

  logger.debug('Bluesky 投稿データ', { postObj });
  await agent.post(postObj);
  logger.info('Bluesky への投稿に成功しました', { link });
};
