import { abortable } from '@github-actions/shared/abortable';
import * as AtprotoAPI from '@atproto/api';
import type { BlobRef } from '@atproto/api';
import type { PublishToBlueskyParams } from '../../types/index.ts';
import { RETRY_CONFIG } from '../../config/constants.ts';
import { retry } from '@github-actions/shared/retry';
import { logger } from '@github-actions/shared/logger';

export default async ({ agent, richText, title, link, mimeType, image }: PublishToBlueskyParams): Promise<void> => {
  const thumb = await (async (): Promise<BlobRef | undefined> => {
    if (!(image instanceof Uint8Array && typeof mimeType === 'string')) return;
    logger.debug('Uploading image', {
      imageByteLength: image.byteLength,
      encoding: mimeType,
    });

    try {
      return await retry(
        async () => {
          const c = new AbortController();
          // タイムアウト設定
          const timeoutId = setTimeout(() => {
            logger.warn('Image upload timeout', {
              timeout: RETRY_CONFIG.IMAGE_UPLOAD_TIMEOUT_MS,
            });
            c.abort();
          }, RETRY_CONFIG.IMAGE_UPLOAD_TIMEOUT_MS);

          try {
            // 画像をアップロード
            const uploadedImage = await abortable(
              agent.uploadBlob(image, {
                encoding: mimeType,
              }),
              c.signal,
            );
            logger.info('Successfully uploaded image', {
              size: uploadedImage.data.blob.size,
            });

            return uploadedImage.data.blob;
          } finally {
            clearTimeout(timeoutId);
          }
        },
        {
          maxRetries: RETRY_CONFIG.IMAGE_UPLOAD_MAX_RETRIES,
          onRetry: (error, attempt) => {
            logger.warn('Retrying image upload', { attempt, error: String(error) });
          },
        },
      );
    } catch (error) {
      logger.error('Failed to upload image after retries', error);
      return undefined;
    }
  })();

  const postObj: Partial<AtprotoAPI.AppBskyFeedPost.Record> & Omit<AtprotoAPI.AppBskyFeedPost.Record, 'createdAt'> = {
    $type: 'app.bsky.feed.post',
    text: richText.text,
    facets: richText.facets,
    embed: thumb
      ? {
          $type: 'app.bsky.embed.external',
          external: {
            uri: link,
            title,
            description: '',
            thumb,
          },
        }
      : {
          $type: 'app.bsky.embed.external',
          external: {
            uri: link,
            title,
            description: '',
          },
        },
    langs: ['ja'],
  };

  logger.debug('Posting to Bluesky', { link, title });
  await agent.post(postObj);
  logger.info('Successfully posted to Bluesky', { link });
};
