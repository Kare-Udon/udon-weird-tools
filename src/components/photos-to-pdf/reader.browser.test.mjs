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
