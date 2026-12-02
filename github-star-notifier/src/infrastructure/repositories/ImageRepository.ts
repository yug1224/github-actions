/**
 * ImageRepository 実装
 *
 * ImageProcessor をラップして IImageRepository を提供する
 */

import type { IImageRepository } from '../../domain/repositories/IImageRepository.ts';
import type { ProcessedImageResult } from '../../types/index.ts';
import processImageFile from '../external/ImageProcessor.ts';

export class ImageRepository implements IImageRepository {
  async processImage(imageUrl: string, timestamp: number): Promise<ProcessedImageResult> {
    return await processImageFile(imageUrl, timestamp);
  }
}
