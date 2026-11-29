import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from './run.ts';

test('横图和竖图分别保留完整比例，以 96 DPI 折算页面', () => {
  assert.deepEqual(run({ width: 1600, height: 900 }), { width: 1200, height: 675 });
  assert.deepEqual(run({ width: 960, height: 1440 }), { width: 720, height: 1080 });
});

test('全景照片等比缩放至 PDF 页面边长上限', () => {
  assert.deepEqual(run({ width: 48000, height: 2000 }), { width: 14400, height: 600 });
});

test('拒绝无效的照片尺寸', () => {
  for (const value of [0, -1, NaN, Infinity, 1.5]) {
    assert.throws(() => run({ width: 1, height: value }), RangeError);
  }
});

test('横竖图共用 A4 纸张，整份文档可切换方向', () => {
  const points = mm => mm * (72 / 25.4);
  for (const [width, height] of [[800, 1200], [1200, 800]]) {
    assert.deepEqual(run({ width, height, paper: 'a4' }), { width: points(210), height: points(297) });
    assert.deepEqual(run({ width, height, paper: 'a4', orientation: 'landscape' }),
      { width: points(297), height: points(210) });
  }
});

test('A3、A5 和 Letter 使用各自的纸张规格', () => {
  const input = { width: 100, height: 100 };
  assert.deepEqual(run({ ...input, paper: 'a3' }), { width: 297 * (72 / 25.4), height: 420 * (72 / 25.4) });
  assert.deepEqual(run({ ...input, paper: 'a5' }), { width: 148 * (72 / 25.4), height: 210 * (72 / 25.4) });
  assert.deepEqual(run({ ...input, paper: 'letter' }), { width: 612, height: 792 });
});
