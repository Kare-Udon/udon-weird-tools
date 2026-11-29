import type { ToolManifest } from '../_types';

export const manifest = {
  slug: 'photos-to-pdf',
  version: '1.0.0',
  category: 'data',
  tags: ['photo', 'image', 'pdf'],
  status: 'experimental',
  runtime: 'client',
  execution: { mode: 'worker', worker: true, pure: true },
  ui: { resultType: 'download' },
  i18n: {
    name: { 'zh-CN': '照片转 PDF', en: 'Photos to PDF', ja: '写真を PDF に変換' },
    description: {
      'zh-CN': '将多张照片合成一份 PDF，逐页预览并下载。',
      en: 'Combine photos into one PDF, preview its pages, and download it.',
      ja: '複数の写真を一つの PDF にまとめ、各ページを確認してダウンロードできます。',
    },
  },
} as const satisfies ToolManifest;
