const ptPerMm = 72 / 25.4;
const paperSizes = {
  a4: [210 * ptPerMm, 297 * ptPerMm],
  a3: [297 * ptPerMm, 420 * ptPerMm],
  a5: [148 * ptPerMm, 210 * ptPerMm],
  letter: [612, 792],
} as const;

export type PhotoPaper = 'original' | keyof typeof paperSizes;
export type PaperOrientation = 'portrait' | 'landscape';
export type PhotoPageInput = { width: number; height: number; paper?: PhotoPaper; orientation?: PaperOrientation };
export type PhotoPageOutput = { width: number; height: number };

export function run({ width, height, paper = 'original', orientation = 'portrait' }: PhotoPageInput): PhotoPageOutput {
  if (![width, height].every(value => Number.isSafeInteger(value) && value > 0)) {
    throw new RangeError('Invalid photo dimensions');
  }
  if (paper === 'original') {
    const pointsPerPixel = Math.min(72 / 96, 14400 / Math.max(width, height));
    return { width: width * pointsPerPixel, height: height * pointsPerPixel };
  }
  const [short, long] = paperSizes[paper];
  return orientation === 'portrait' ? { width: short, height: long } : { width: long, height: short };
}
