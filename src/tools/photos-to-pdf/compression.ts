export const presets = {
  balanced: { quality: 78, maxEdge: 2400 },
  small: { quality: 55, maxEdge: 1600 },
} as const;

export type CompressionPreset = keyof typeof presets;
export type PhotoCompression = 'none' | CompressionPreset;

export function rasterSize(width: number, height: number, preset: CompressionPreset) {
  const scale = Math.min(1, presets[preset].maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function choosePdf(original: Blob, compressed: Blob): Blob {
  return compressed.size < original.size ? compressed : original;
}
