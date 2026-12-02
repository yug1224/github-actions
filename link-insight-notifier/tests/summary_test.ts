import { expect, test } from 'vitest';
import {
  generateArticleSummary,
  generateValidatedSummary,
  generateYouTubeSummary,
  type SummaryGenerationClient,
} from '../src/geminiSummaryClient.ts';

test('generateArticleSummary - 空テキストなら空文字を返す', async () => {
  let called = false;
  const client: SummaryGenerationClient = {
    async generateText() {
      called = true;
      return '';
    },
  };

  const result = await generateArticleSummary('   ', client);
  expect(result).toBe('');
  expect(called).toBe(false);
});

test('generateArticleSummary - フォーマット合格する要約をそのまま返す', async () => {
  const validSummary =
    'TypeScript の型推論を高速化する新しいコンパイラ構成の解説記事で、ビルド短縮の仕組みがわかる\n大規模モノレポの CI 改善を考えるときに役立ちそう';
  const client: SummaryGenerationClient = {
    async generateText(_contents, systemInstruction) {
      expect(systemInstruction).toContain('記事の主題');
      return validSummary;
    },
  };

  const result = await generateArticleSummary('記事本文テスト', client);
  expect(result).toBe(validSummary);
});

test('generateValidatedSummary - フォーマット不合格時にフィードバック付きで再生成する', async () => {
  const receivedPrompts: string[] = [];
  let attempt = 0;
  const client: SummaryGenerationClient = {
    async generateText(_contents, systemInstruction) {
      receivedPrompts.push(systemInstruction);
      attempt++;
      if (attempt === 1) {
        return '句点を含む1行だけの要約。';
      }
      return 'Rust 製の超高速 Python リンターで、既存ツールをまとめて置き換えられる\nCI の実行時間を短くしたい場面で重宝しそう';
    },
  };

  const result = await generateValidatedSummary({
    contentType: 'article',
    contents: [{ role: 'user', parts: [{ text: 'テスト' }] }],
    client,
  });

  expect(attempt).toBe(2);
  expect(receivedPrompts[1]).toContain('# 修正指示');
  expect(receivedPrompts[1]).toContain('句点（。）');
  expect(result).toContain('Rust 製の超高速 Python リンター');
});

test('generateYouTubeSummary - YouTube 向けの指示文と動画 URL を渡す', async () => {
  let capturedPrompt = '';
  const client: SummaryGenerationClient = {
    async generateText(_contents, systemInstruction) {
      capturedPrompt = systemInstruction;
      return 'モダンな CSS レイアウト手法を実例付きで解説する動画で、レスポンシブ対応の勘所がまとまっている\nフロントエンド設計の見直し前に観ると良さそう';
    },
  };

  const result = await generateYouTubeSummary('https://www.youtube.com/watch?v=example', client);
  expect(capturedPrompt).toContain('動画のテーマ');
  expect(result).toContain('モダンな CSS レイアウト手法');
});

test('generateValidatedSummary - 2回目以降が空応答なら直前の要約を返す', async () => {
  let attempt = 0;
  const client: SummaryGenerationClient = {
    async generateText() {
      attempt++;
      if (attempt === 1) {
        return '句点を含む1行目の要約。';
      }
      return '';
    },
  };

  const result = await generateValidatedSummary({
    contentType: 'article',
    contents: [{ role: 'user', parts: [{ text: 'テスト' }] }],
    client,
  });

  expect(attempt).toBe(2);
  expect(result).toBe('句点を含む1行目の要約。');
});

test('generateValidatedSummary - 404 のような 4xx API エラー時はリトライせず即失敗する', async () => {
  let calls = 0;
  const client: SummaryGenerationClient = {
    async generateText() {
      calls++;
      throw Object.assign(new Error('models/gemini-flash-lite-latest is not found'), { status: 404 });
    },
  };

  await expect(
    generateValidatedSummary({
      contentType: 'article',
      contents: [{ role: 'user', parts: [{ text: 'テスト' }] }],
      client,
    }),
  ).rejects.toThrow('not found');
  expect(calls).toBe(1);
});

test('generateValidatedSummary - 429 エラー時はリトライして成功できる', async () => {
  let calls = 0;
  const client: SummaryGenerationClient = {
    async generateText() {
      calls++;
      if (calls === 1) {
        throw Object.assign(new Error('rate limit'), { status: 429 });
      }
      return 'TypeScript の型推論を高速化する新しいコンパイラ構成の解説記事で、ビルド短縮の仕組みがわかる\n大規模モノレポの CI 改善を考えるときに役立ちそう';
    },
  };

  const result = await generateValidatedSummary({
    contentType: 'article',
    contents: [{ role: 'user', parts: [{ text: 'テスト' }] }],
    client,
  });
  expect(calls).toBe(2);
  expect(result).toContain('TypeScript');
});
