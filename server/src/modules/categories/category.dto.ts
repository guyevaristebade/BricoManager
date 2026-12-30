import { z } from 'zod';
import { requiredText } from '@common/utils/fields';

export const categorySchema = z.object({ categoryName: requiredText('Nom', 60) });
export type CategoryInput = z.infer<typeof categorySchema>;
