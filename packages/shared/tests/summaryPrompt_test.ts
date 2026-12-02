import { expect, test } from 'vitest';
import {
  buildSummarySystemPrompt,
  buildSummaryUserMessage,
  SUMMARY_RULES,
  validateSummaryFormat,
} from '../src/summaryPrompt.ts';

test('buildSummarySystemPrompt - ルール・文字数・読点許可・句点禁止を含む', () => {
  const prompt = buildSummarySystemPrompt({ contentType: 'repository' });
  expect(prompt).toContain(`${SUMMARY_RULES.MAX_LENGTH} 文字以内`);
  expect(prompt).toContain('2 行構成');
  expect(prompt).toContain('読点（、）');
  expect(prompt).toContain('句点（。）: 使用しない');
  expect(prompt).toContain('GitHub リポジトリ');
});

test('buildSummarySystemPrompt - コンテンツ種別ごとの観点を切り替えられる', () => {
  expect(buildSummarySystemPrompt({ contentType: 'article' })).toContain('記事の主題');
  expect(buildSummarySystemPrompt({ contentType: 'pdf' })).toContain('資料・スライド');
  expect(buildSummarySystemPrompt({ contentType: 'youtube' })).toContain('動画のテーマ');
});

test('buildSummarySystemPrompt - フィードバック指定時は修正指示を追記する', () => {
  const prompt = buildSummarySystemPrompt({ feedback: '句点（。）は使用しないでください' });
  expect(prompt).toContain('# 修正指示');
  expect(prompt).toContain('句点（。）は使用しないでください');
});

test('buildSummaryUserMessage - URL と本文抜粋の両方を含め、長文は切り詰める', () => {
  const longText = 'あ'.repeat(SUMMARY_RULES.MAX_CONTEXT_CHARS + 500);
  const message = buildSummaryUserMessage({
    contentType: 'repository',
    url: 'https://github.com/astral-sh/ruff',
    textContent: longText,
  });

  expect(message).toContain('https://github.com/astral-sh/ruff');
  expect(message).toContain('本文抜粋:');
  expect(message).toContain('...');
  expect(message.length).toBeLessThan(longText.length);
});

test('buildSummaryUserMessage - PDF/YouTube でも明確な指示文を返す', () => {
  expect(buildSummaryUserMessage({ contentType: 'pdf' })).toContain('PDF 資料');
  expect(buildSummaryUserMessage({ contentType: 'youtube', url: 'https://www.youtube.com/watch?v=abc' })).toContain(
    'YouTube 動画',
  );
});

test('validateSummaryFormat - 読点あり・句点なしの2行構成は合格する', () => {
  const summary =
    'Rust 製の超高速 Python リンター兼フォーマッターで、Flake8 や Black の置き換えになるツール\nCI の待ち時間を一気に削れそうで良さそう';
  const result = validateSummaryFormat(summary);
  expect(result.isValid).toBe(true);
  expect(result.errors).toEqual([]);
});

test('validateSummaryFormat - 1行のみ・空行混入・3行以上は不合格になる', () => {
  expect(validateSummaryFormat('1行だけの要約').isValid).toBe(false);
  expect(validateSummaryFormat('1行目\n\n2行目').isValid).toBe(false);
  expect(validateSummaryFormat('1行目\n2行目\n3行目').isValid).toBe(false);
});

test('validateSummaryFormat - 句点（。）・箇条書き記号・前置き・文字数超過は不合格になる', () => {
  expect(validateSummaryFormat('高速なツール。\nCI が速くなりそう').isValid).toBe(false);
  expect(validateSummaryFormat('- 高速なツール\n- CI が速くなりそう').isValid).toBe(false);
  expect(validateSummaryFormat('要約: 高速なツール\nCI が速くなりそう').isValid).toBe(false);
  expect(validateSummaryFormat(`${'あ'.repeat(70)}\n${'い'.repeat(70)}`).isValid).toBe(false);
});
