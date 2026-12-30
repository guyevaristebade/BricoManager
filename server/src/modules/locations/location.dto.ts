import { z } from 'zod';
import { requiredText } from '@common/utils/fields';

export const createLocationSchema = z.object({ locationName: requiredText('Nom', 60) });
export const updateLocationSchema = createLocationSchema.partial();

export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
