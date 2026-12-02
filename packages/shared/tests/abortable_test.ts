import { expect, test } from 'vitest';
import { abortable } from '../src/abortable.ts';

test('abortable - 正常完了時は Promise の結果を返す', async () => {
  const controller = new AbortController();
  const result = await abortable(Promise.resolve('ok'), controller.signal);
  expect(result).toBe('ok');
});

test('abortable - すでに中断済みの signal なら即 reject する', async () => {
  const controller = new AbortController();
  controller.abort(new Error('already aborted'));
  await expect(abortable(Promise.resolve('ok'), controller.signal)).rejects.toThrow('already aborted');
});

test('abortable - 実行中に abort されたら reject する', async () => {
  const controller = new AbortController();
  const neverResolves = new Promise<string>(() => {});
  const promise = abortable(neverResolves, controller.signal);
  controller.abort(new Error('timed out'));
  await expect(promise).rejects.toThrow('timed out');
});
