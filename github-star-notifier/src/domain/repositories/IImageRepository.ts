/**
 * IImageRepository
 *
 * OGP 画像の取得とリサイズを抽象化するリポジトリインターフェース
 */

import type { ProcessedImageResult } from '../../types/index.ts';

export interface IImageRepository {
  processImage(imageUrl: string, timestamp: number): Promise<ProcessedImageResult>;
}
