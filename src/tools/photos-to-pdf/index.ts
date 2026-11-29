import type { ToolModule } from '../_types';
import { examples } from './examples';
import { manifest } from './manifest';
import { run, type PhotoPageInput, type PhotoPageOutput } from './run';
import { inputFields } from './schema';

export { examples, manifest, inputFields, run };
export type { PhotoPageInput, PhotoPageOutput };
export default { manifest, inputFields, examples, run } satisfies ToolModule<PhotoPageInput, PhotoPageOutput>;
