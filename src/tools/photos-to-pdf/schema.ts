import type { ToolField } from '../_types';

export const photosField = {
  name: 'photos',
  type: 'file',
  accept: 'image/jpeg,image/png,image/webp,image/avif',
  required: true,
  label: { 'zh-CN': '选择照片', en: 'Choose photos', ja: '写真を選択' },
} as const satisfies ToolField;

export const paperField = {
  name: 'paper', type: 'select', defaultValue: 'original',
  label: { 'zh-CN': '页面大小', en: 'Page size', ja: '用紙サイズ' },
  options: [
    { value: 'original', label: { 'zh-CN': '跟随照片', en: 'Match photo', ja: '写真に合わせる' } },
    { value: 'a4', label: { 'zh-CN': 'A4', en: 'A4', ja: 'A4' } },
    { value: 'a3', label: { 'zh-CN': 'A3', en: 'A3', ja: 'A3' } },
    { value: 'a5', label: { 'zh-CN': 'A5', en: 'A5', ja: 'A5' } },
    { value: 'letter', label: { 'zh-CN': 'Letter', en: 'Letter', ja: 'レター' } },
  ],
} as const satisfies ToolField;

export const orientationField = {
  name: 'orientation', type: 'select', defaultValue: 'portrait',
  label: { 'zh-CN': '纸张方向', en: 'Orientation', ja: '用紙の向き' },
  options: [
    { value: 'portrait', label: { 'zh-CN': '纵向', en: 'Portrait', ja: '縦' } },
    { value: 'landscape', label: { 'zh-CN': '横向', en: 'Landscape', ja: '横' } },
  ],
} as const satisfies ToolField;

export const compressionField = {
  name: 'compression', type: 'select', defaultValue: 'none',
  label: { 'zh-CN': '图片压缩', en: 'Image compression', ja: '画像圧縮' },
  options: [
    { value: 'none', label: { 'zh-CN': '不压缩', en: 'Off', ja: '圧縮しない' } },
    { value: 'balanced', label: { 'zh-CN': '均衡', en: 'Balanced', ja: 'バランス' } },
    { value: 'small', label: { 'zh-CN': '更小文件', en: 'Smaller file', ja: 'サイズ優先' } },
  ],
} as const satisfies ToolField;

export const inputFields = [photosField, paperField, orientationField, compressionField];
