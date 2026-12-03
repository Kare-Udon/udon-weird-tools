import type { LocalizedText } from '../_types';

export const copy = {
  replace: { 'zh-CN': '重新选图', en: 'Replace photos', ja: '写真を選び直す' },
  preview: { 'zh-CN': 'PDF 预览', en: 'PDF preview', ja: 'PDF プレビュー' },
  download: { 'zh-CN': '下载 PDF', en: 'Download PDF', ja: 'PDF をダウンロード' },
  share: { 'zh-CN': '分享 PDF', en: 'Share PDF', ja: 'PDF を共有' },
  shareFailed: { 'zh-CN': '分享失败，请重试。', en: 'Sharing failed. Try again.', ja: '共有できませんでした。もう一度お試しください。' },
  size: { 'zh-CN': 'PDF 大小', en: 'PDF size', ja: 'PDF サイズ' },
  compressFailed: { 'zh-CN': '压缩失败，可选择「不压缩」生成 PDF。', en: 'Compression failed. Select Off to generate the PDF.', ja: '圧縮できませんでした。「圧縮しない」で PDF を作成できます。' },
  page: { 'zh-CN': '页码', en: 'Page number', ja: 'ページ番号' },
  zoom: { 'zh-CN': '缩放', en: 'Zoom', ja: 'ズーム' },
  pageFit: { 'zh-CN': '适合整页', en: 'Fit page', ja: 'ページ全体' },
  pageWidth: { 'zh-CN': '适合宽度', en: 'Fit width', ja: '幅に合わせる' },
  previous: { 'zh-CN': '上一页', en: 'Previous page', ja: '前のページ' },
  next: { 'zh-CN': '下一页', en: 'Next page', ja: '次のページ' },
  generating: { 'zh-CN': '正在生成 PDF', en: 'Creating PDF', ja: 'PDF を作成中' },
  invalid: { 'zh-CN': '无法读取照片', en: 'Could not read photo', ja: '写真を読み込めません' },
  failed: { 'zh-CN': 'PDF 生成失败', en: 'Could not create PDF', ja: 'PDF を作成できません' },
  previewFailed: { 'zh-CN': '无法预览 PDF', en: 'Could not preview PDF', ja: 'PDF を表示できません' },
} satisfies Record<string, LocalizedText>;
