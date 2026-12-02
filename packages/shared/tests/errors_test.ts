import { expect, test } from 'vitest';
import { AppError, AuthError, FileNotFoundError, ImageProcessError, NetworkError, UploadError } from '../src/errors.ts';

test('AppError は基本的なエラー情報を持つ', () => {
  const error = new AppError('テストエラー', 'UNKNOWN_ERROR', { key: 'value' });
  expect(error.message).toBe('テストエラー');
  expect(error.code).toBe('UNKNOWN_ERROR');
  expect(error.context).toEqual({ key: 'value' });
  expect(error.name).toBe('AppError');
});

test('AppError は cause を保持し toJSON に含める', () => {
  const cause = new Error('元のエラー');
  const error = new AppError('ラップされたエラー', 'UNKNOWN_ERROR', { key: 'value' }, cause);
  expect(error.cause).toBe(cause);

  const json = error.toJSON();
  expect(json.name).toBe('AppError');
  expect(json.cause).toBe('元のエラー');
  expect(typeof json.stack).toBe('string');
});

test('FileNotFoundError はファイルパスを持つ', () => {
  const error = new FileNotFoundError('/path/to/file.txt');
  expect(error.message).toContain('/path/to/file.txt');
  expect(error.code).toBe('FILE_NOT_FOUND');
  expect(error.context?.filePath).toBe('/path/to/file.txt');
  expect(error).toBeInstanceOf(AppError);
});

test('NetworkError は URL とステータスコードを持つ', () => {
  const error = new NetworkError('https://example.com', 404);
  expect(error.message).toContain('https://example.com');
  expect(error.code).toBe('NETWORK_ERROR');
  expect(error.context?.url).toBe('https://example.com');
  expect(error.context?.statusCode).toBe(404);
  expect(error).toBeInstanceOf(AppError);
});

test('ImageProcessError / UploadError / AuthError が適切なコードを持つ', () => {
  const imgErr = new ImageProcessError('画像処理失敗', { size: 1000 });
  expect(imgErr.code).toBe('IMAGE_PROCESS_ERROR');

  const uploadErr = new UploadError('アップロード失敗', { fileName: 'test.avif' });
  expect(uploadErr.code).toBe('UPLOAD_ERROR');

  const authErr = new AuthError('Bluesky');
  expect(authErr.code).toBe('AUTH_ERROR');
  expect(authErr.message).toContain('Bluesky');
});
