import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PDFDocument } from 'pdf-lib';

const playwright = await import(process.env.PHOTO_PDF_PLAYWRIGHT_MODULE ?? 'playwright').catch(() => null);
const address = process.env.PHOTO_PDF_PREVIEW_URL ?? 'http://127.0.0.1:4367/zh-CN/tools/photos-to-pdf';

for (const device of ['Desktop Chrome', 'iPhone 15']) {
  test(device + ' 连续阅读、页码、缩放和下载', { skip: !playwright }, async () => {
    const preset = playwright.devices[device];
    const mobile = preset.isMobile;
    const browser = await playwright[preset.defaultBrowserType].launch(mobile ? {} : { channel: 'chrome' });
    try {
      const page = await browser.newPage({ ...preset, locale: 'zh-CN' });
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(address);
      const data = await page.evaluate(() => ['#f00', '#080', '#00f'].map((color, index) => {
        const canvas = document.createElement('canvas');
        canvas.width = index === 1 ? 640 : 320;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png').split(',')[1];
      }));
      const files = data.map((bytes, i) => ({
        name: 'source-photo-' + i + '.png', mimeType: 'image/png', buffer: Buffer.from(bytes, 'base64'),
      }));
      const activate = button => mobile ? button.tap() : button.click();
      const chooser = page.waitForEvent('filechooser');
      await activate(page.getByRole('button', { name: '选择照片' }));
      await (await chooser).setFiles(files);
      await page.getByRole('link', { name: '下载 PDF' }).waitFor();
      await page.locator('canvas').first().waitFor();
      assert.doesNotMatch(await page.locator('main').innerText(), /source-photo-/);
      const reader = page.getByRole('region', { name: 'PDF 预览', exact: true });
      const pages = reader.locator('[data-page-number]');
      assert.equal(await pages.count(), 3);
      const field = reader.getByRole('spinbutton', { name: '页码' });
      await field.fill('3');
      await field.press('Enter');
      await pages.nth(2).locator('canvas').first().waitFor();
      assert.ok(await reader.getByRole('button', { name: '下一页' }).isDisabled());
      const scroll = reader.locator('.photo-pdf-scroll');
      await scroll.evaluate(el => { el.scrollTop = 0; });
      await page.waitForFunction(el => el.value === '1', await field.elementHandle());
      await activate(reader.getByRole('button', { name: '下一页' }));
      assert.equal(await field.inputValue(), '2');
      const zoom = reader.getByRole('combobox', { name: '缩放' });
      const width = await pages.first().evaluate(el => el.clientWidth);
      await zoom.selectOption('3');
      await page.waitForFunction(({ el, width }) => el.clientWidth !== width, { el: await pages.first().elementHandle(), width });
      await zoom.selectOption('page-width');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      async function readDownload() {
        const download = page.waitForEvent('download');
        await activate(page.getByRole('link', { name: '下载 PDF' }));
        return PDFDocument.load(await readFile(await (await download).path()));
      }
      const original = await readDownload();
      assert.deepEqual(original.getPages().map(p => p.getSize()), [
        { width: 240, height: 360 }, { width: 480, height: 360 }, { width: 240, height: 360 },
      ]);
      const size = page.getByRole('combobox', { name: '页面大小' });
      await size.selectOption('a4');
      await reader.locator('[data-page-number="1"] canvas').first().waitFor();
      const a4 = await readDownload();
      for (const p of a4.getPages()) {
        assert.ok(Math.abs(p.getWidth() - 595.276) < 0.001 && Math.abs(p.getHeight() - 841.89) < 0.001);
      }
      // 第二页是横图。取样上下白边、中间绿色，检查白边相等且图像占满纸宽。
      await activate(reader.getByRole('button', { name: '下一页' }));
      const green = reader.locator('[data-page-number="2"] canvas').first();
      await green.waitFor();
      const edges = await green.evaluate(canvas => {
        const { width, height } = canvas;
        const ctx = canvas.getContext('2d');
        const line = ctx.getImageData(Math.floor(width / 2), 0, 1, height).data;
        const rows = [];
        for (let y = 0; y < height; y++) if (line[y * 4] < 30 && line[y * 4 + 1] > 90) rows.push(y);
        const left = ctx.getImageData(2, Math.floor(height / 2), 1, 1).data;
        const right = ctx.getImageData(width - 3, Math.floor(height / 2), 1, 1).data;
        return {
          top: rows[0], bottom: height - 1 - rows.at(-1), dpr: devicePixelRatio,
          heightError: Math.abs(rows.length - width * 480 / 640),
          fillsWidth: left[0] < 30 && right[0] < 30,
        };
      });
      // PDF.js 将页面对齐到 CSS 像素，Retina 画布的物理像素需按 DPR 换算。
      assert.ok(edges.top > 0 && Math.abs(edges.top - edges.bottom) <= edges.dpr, JSON.stringify(edges));
      assert.ok(edges.heightError <= edges.dpr && edges.fillsWidth, JSON.stringify(edges));
      await page.getByRole('combobox', { name: '纸张方向' }).selectOption('landscape');
      const landscape = await readDownload();
      for (const p of landscape.getPages()) {
        assert.ok(Math.abs(p.getWidth() - 841.89) < 0.001 && Math.abs(p.getHeight() - 595.276) < 0.001);
      }
      await activate(page.getByRole('button', {name:'重置'}));
      await page.getByRole('button', {name:'选择照片'}).waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

test('iPhone 15 分享当前 PDF，并处理取消、失败和不支持文件分享的情况', { skip: !playwright }, async () => {
  const browser = await playwright.webkit.launch();
  try {
    const page = await browser.newPage({ ...playwright.devices['iPhone 15'], locale: 'zh-CN' });
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => {
      window.pdfShareMode = 'success';
      Object.defineProperty(navigator, 'canShare', { value: ({ files }) =>
        window.pdfShareMode !== 'unsupported' && files?.length === 1 && files[0].type === 'application/pdf' });
      Object.defineProperty(navigator, 'share', { value: async ({ files }) => {
        window.sharedPdf = files[0];
        window.shareWasActivated = navigator.userActivation.isActive;
        if (window.pdfShareMode !== 'success') throw new DOMException('', window.pdfShareMode);
      } });
    });
    await page.goto(address);
    await page.getByRole('button', { name: '选择照片' }).waitFor();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: '选择照片' }).tap();
    await (await chooser).setFiles({
      name: '相册.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGM0TpvJAANMDEgANwcAPGIBOuO+B0IAAAAASUVORK5CYII=', 'base64'),
    });
    const download = page.getByRole('link', { name: '下载 PDF' });
    const share = page.getByRole('button', { name: '分享 PDF' });
    await download.waitFor();
    await share.waitFor();
    const [left, right] = await Promise.all([download.boundingBox(), share.boundingBox()]);
    assert.ok(right.x >= left.x + left.width - 1 && Math.abs(right.y + right.height / 2 - left.y - left.height / 2) <= 1);
    await share.tap();
    const match = await download.evaluate(async link => {
      const file = window.sharedPdf;
      const expected = await (await fetch(link.href)).arrayBuffer();
      const actual = new Uint8Array(await file.arrayBuffer());
      return file.name === link.download && file.type === 'application/pdf' && window.shareWasActivated &&
        expected.byteLength === actual.length && new Uint8Array(expected).every((b, i) => b === actual[i]);
    });
    assert.ok(match);
    await page.evaluate(() => { window.pdfShareMode = 'AbortError'; });
    await share.tap();
    assert.equal(await page.getByRole('alert').count(), 0);
    await page.evaluate(() => { window.pdfShareMode = 'NotAllowedError'; });
    await share.tap();
    await page.getByRole('alert').filter({ hasText: '分享失败' }).waitFor();
    await page.evaluate(() => { window.pdfShareMode = 'unsupported'; });
    await page.getByRole('combobox', { name: '页面大小' }).selectOption('a4');
    await download.waitFor();
    assert.equal(await share.count(), 0);
    assert.equal(await page.getByRole('alert').count(), 0);
  } finally {
    await browser.close();
  }
});

for (const device of ['Desktop Chrome', 'iPhone 15']) {
  test(device + ' 实际 PDF 大小与压缩档位', { skip: !playwright }, async () => {
    const preset = playwright.devices[device];
    const browser = await playwright[preset.defaultBrowserType].launch(preset.isMobile ? {} : { channel: 'chrome' });
    try {
      const page = await browser.newPage({ ...preset, locale: 'zh-CN' });
      await page.goto(address);
      const sample = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 1720;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');
        const data = ctx.createImageData(canvas.width, canvas.height);
        let seed = 17;
        for (let i = 0; i < data.data.length; i += 4) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          data.data.set([seed >>> 24, (seed >>> 16) & 255, (seed >>> 8) & 255, 255], i);
        }
        ctx.putImageData(data, 0, 0);
        return canvas.toDataURL('image/jpeg', 0.98).split(',')[1];
      });
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: '选择照片' }).click();
      await (await chooser).setFiles({ name: '色彩.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(sample, 'base64') });
      const mode = page.getByRole('combobox', { name: '图片压缩' });
      async function readResult() {
        const download = page.waitForEvent('download');
        await page.getByRole('link', { name: '下载 PDF' }).click();
        const bytes = await readFile(await (await download).path());
        const size = page.locator('.photo-pdf-size data');
        assert.equal(Number(await size.getAttribute('value')), bytes.length);
        const formatted = bytes.length >= 1e6 ? (bytes.length / 1e6).toFixed(2) + ' MB' : (bytes.length / 1000).toFixed(1) + ' KB';
        assert.equal(await size.innerText(), formatted);
        const doc = await PDFDocument.load(bytes);
        assert.deepEqual(doc.getPages().map(p => p.getSize()), [{ width: 1290, height: 360 }]);
        return bytes;
      }
      assert.equal(await mode.inputValue(), 'none');
      const original = await readResult();
      await mode.selectOption('balanced');
      const balanced = await readResult();
      await mode.selectOption('small');
      const small = await readResult();
      assert.ok(small.length < balanced.length && balanced.length < original.length);
      await page.locator('.photo-pdf-preview canvas').first().waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await mode.selectOption('none');
      assert.deepEqual(await readResult(), original);
    } finally {
      await browser.close();
    }
  });
}
