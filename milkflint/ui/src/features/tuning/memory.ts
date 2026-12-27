import { z } from 'zod';

/** The router's memory, and what zram-swap keeps compressed of it; in MB. */
export const memorySchema = z.object({ total: z.number(), zram: z.number(), zram_used: z.number() });
export type Memory = z.output<typeof memorySchema>;
