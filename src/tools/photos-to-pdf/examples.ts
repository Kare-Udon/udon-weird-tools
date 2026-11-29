import type { ToolExample } from '../_types';
import type { PhotoPageInput } from './run';

export const examples = [{
  name: { 'zh-CN': '横向照片', en: 'Landscape photo', ja: '横向きの写真' },
  input: { width: 1600, height: 900 },
}] satisfies ToolExample<PhotoPageInput>[];
