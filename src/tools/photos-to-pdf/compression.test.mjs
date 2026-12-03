import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rasterSize, choosePdf } from './compression.ts';

test('压缩只等比缩小超出上限的图片，不放大小图', () => {
  assert.deepEqual(rasterSize(4800, 3200, 'balanced'), { width: 2400, height: 1600 });
  assert.deepEqual(rasterSize(3000, 6000, 'small'), { width: 800, height: 1600 });
  assert.deepEqual(rasterSize(357, 123, 'small'), { width: 357, height: 123 });
  assert.deepEqual(rasterSize(1, 6000, 'small'), { width: 1, height: 1600 });
});

test('按最终 PDF 字节大小选取结果，等大时也保留原件', () => {
  const original = new Blob(['1234']);
  const smaller = new Blob(['12']);
  assert.equal(choosePdf(original, smaller), smaller);
  assert.equal(choosePdf(original, new Blob(['1234'])), original);
  assert.equal(choosePdf(original, new Blob(['12345'])), original);
});
