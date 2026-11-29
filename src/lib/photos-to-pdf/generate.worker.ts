import { PDFDocument } from 'pdf-lib';
import { inspectImageHeader } from '../image-splitter/browser';
import { run as pageSize, type PhotoPaper, type PaperOrientation } from '../../tools/photos-to-pdf/run';

export type GenerationRequest = { files: File[]; paper: PhotoPaper; orientation: PaperOrientation };

export type GenerationUpdate =
  | { type: 'progress'; completed: number }
  | { type: 'ready'; pdf: Blob }
  | { type: 'error'; filename?: string };

async function embedPhoto(doc: PDFDocument, file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const header = inspectImageHeader(bytes);
  if (!header || header.animated) throw new Error('Unsupported photo');

  if (header.format === 'jpeg' && header.orientation === 1) return doc.embedJpg(bytes);
  if (header.format === 'png') return doc.embedPng(bytes);

  // 让浏览器应用 EXIF 方向，并把 PDF 不支持的图片格式转换为 JPEG。
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, bitmap.width, bitmap.height);
    context.drawImage(bitmap, 0, 0);
    const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
    return await doc.embedJpg(await jpeg.arrayBuffer());
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 1;
  }
}

function send(message: GenerationUpdate) {
  self.postMessage(message);
}

self.onmessage = async ({ data: { files, paper, orientation } }: MessageEvent<GenerationRequest>) => {
  let filename: string | undefined;
  try {
    const doc = await PDFDocument.create({ updateMetadata: false });
    for (const [index, file] of files.entries()) {
      filename = file.name;
      const image = await embedPhoto(doc, file);
      const page = pageSize({ width: image.width, height: image.height, paper, orientation });
      const size = image.scaleToFit(page.width, page.height);
      doc.addPage([page.width, page.height]).drawImage(image, {
        ...size, x: (page.width - size.width) / 2, y: (page.height - size.height) / 2,
      });
      await image.embed();
      send({ type: 'progress', completed: index + 1 });
    }
    filename = undefined;
    const bytes = await doc.save();
    send({ type: 'ready', pdf: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }) });
  } catch {
    send({ type: 'error', filename });
  }
};
