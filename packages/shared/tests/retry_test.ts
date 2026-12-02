import { expect, test } from 'vitest';
import { retry, retryWithBackoff } from '../src/retry.ts';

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
