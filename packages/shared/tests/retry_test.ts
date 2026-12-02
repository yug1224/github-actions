import { expect, test } from 'vitest';
import { isRetryableApiError, retry, retryWithBackoff } from '../src/retry.ts';

test('retry - 初回成功時はリトライしない', async () => {
  let count = 0;
  const result = await retry(
    async () => {
      count++;
      return 'ok';
    },
    { maxRetries: 3 },
  );
  expect(result).toBe('ok');
  expect(count).toBe(1);
});

test('retry - 失敗後にリトライして成功する', async () => {
  let count = 0;
  const attempts: number[] = [];
  const result = await retry(
    async () => {
      count++;
      if (count < 3) throw new Error('temporary');
      return 'recovered';
    },
    {
      maxRetries: 3,
      onRetry: (_error, attempt) => attempts.push(attempt),
    },
  );
  expect(result).toBe('recovered');
  expect(attempts).toEqual([1, 2]);
});

test('retry - shouldRetry が false なら即座にエラーを送出する', async () => {
  let count = 0;
  await expect(
    retry(
      async () => {
        count++;
        throw new Error('fatal');
      },
      {
        maxRetries: 3,
        shouldRetry: () => false,
      },
    ),
  ).rejects.toThrow('fatal');
  expect(count).toBe(1);
});

test('retryWithBackoff - 短い遅延でリトライ成功する', async () => {
  let count = 0;
  const result = await retryWithBackoff(
    async () => {
      count++;
      if (count < 2) throw new Error('temporary');
      return 'ok';
    },
    { maxRetries: 2 },
    1,
    10,
  );
  expect(result).toBe('ok');
  expect(count).toBe(2);
});

test('isRetryableApiError - 429 以外の 4xx はリトライ不可と判定する', () => {
  expect(isRetryableApiError(Object.assign(new Error('bad request'), { status: 400 }))).toBe(false);
  expect(isRetryableApiError(Object.assign(new Error('unauthorized'), { status: 401 }))).toBe(false);
  expect(isRetryableApiError(Object.assign(new Error('forbidden'), { status: 403 }))).toBe(false);
  expect(isRetryableApiError(Object.assign(new Error('not found'), { status: 404 }))).toBe(false);
});

test('isRetryableApiError - 429・5xx・status なしエラーはリトライ可能と判定する', () => {
  expect(isRetryableApiError(Object.assign(new Error('rate limit'), { status: 429 }))).toBe(true);
  expect(isRetryableApiError(Object.assign(new Error('internal error'), { status: 500 }))).toBe(true);
  expect(isRetryableApiError(Object.assign(new Error('unavailable'), { status: 503 }))).toBe(true);
  expect(isRetryableApiError(new Error('network error'))).toBe(true);
  expect(isRetryableApiError('unknown')).toBe(true);
});
