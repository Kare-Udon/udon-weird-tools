import { PDFDocument } from 'pdf-lib';
import encode, { init } from '@jsquash/jpeg/encode.js';
import encoderUrl from '@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm?url';
import { inspectImageHeader } from '../image-splitter/browser';
import { run as pageSize, type PhotoPaper, type PaperOrientation } from '../../tools/photos-to-pdf/run';
import { choosePdf, presets, rasterSize, type PhotoCompression } from '../../tools/photos-to-pdf/compression';

export type GenerationRequest = {
  files: File[]; paper: PhotoPaper; orientation: PaperOrientation; compression: PhotoCompression; original: Blob | null;
};

export type GenerationUpdate =
  | { type: 'progress'; completed: number; total: number }
  | { type: 'ready'; pdf: Blob; original: Blob }
  | { type: 'error'; filename?: string; compression?: boolean };

async function preparePhoto(doc: PDFDocument, file: File, mode: PhotoCompression) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const header = inspectImageHeader(bytes);
  if (!header || header.animated) throw new Error('Unsupported photo');

  const directJpeg = header.format === 'jpeg' && header.orientation === 1;
  if (mode === 'none' && (directJpeg || header.format === 'png')) {
    const image = directJpeg ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
    return { image, width: image.width, height: image.height };
  }

  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width, height } = bitmap;
  const size = mode === 'none' ? { width, height } : rasterSize(width, height, mode);
  const canvas = new OffscreenCanvas(size.width, size.height);
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, size.width, size.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const jpeg = mode === 'none'
      ? await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 })).arrayBuffer()
      : await encode(context.getImageData(0, 0, size.width, size.height), { quality: presets[mode].quality });
    const image = await doc.embedJpg(directJpeg && bytes.length <= jpeg.byteLength ? bytes : jpeg);
    // PDF 版面始终依据原照片尺寸，只有内嵌的像素数据参与压缩。
    return { image, width, height };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 1;
  }
}

function send(message: GenerationUpdate) {
  self.postMessage(message);
}

self.onmessage = async ({ data }: MessageEvent<GenerationRequest>) => {
  const { files, paper, orientation, compression } = data;
  const total = files.length * (!data.original && compression !== 'none' ? 2 : 1);
  let completed = 0;
  let filename: string | undefined;
  let compressing = false;
  async function generate(mode: PhotoCompression) {
    const doc = await PDFDocument.create({ updateMetadata: false });
    for (const file of files) {
      filename = file.name;
      const photo = await preparePhoto(doc, file, mode);
      const page = pageSize({ width: photo.width, height: photo.height, paper, orientation });
      const scale = Math.min(page.width / photo.width, page.height / photo.height);
      const width = photo.width * scale;
      const height = photo.height * scale;
      doc.addPage([page.width, page.height]).drawImage(photo.image, {
        width, height, x: (page.width - width) / 2, y: (page.height - height) / 2,
      });
      await photo.image.embed();
      send({ type: 'progress', completed: ++completed, total });
    }
    filename = undefined;
    const bytes = await doc.save();
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  }

  try {
    const original = data.original ?? await generate('none');
    let pdf = original;
    if (compression !== 'none') {
      compressing = true;
      await init({ locateFile: () => encoderUrl });
      pdf = choosePdf(original, await generate(compression));
    }
    send({ type: 'ready', pdf, original });
  } catch {
    send({ type: 'error', filename, compression: compressing });
  }
};
