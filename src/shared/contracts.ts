import { z } from 'zod';

export const suppliers = ['A', 'B'] as const;
export type Supplier = typeof suppliers[number];
export const behaviors = ['normal', 'slow', 'timeout', 'empty', 'error', 'retry-twice'] as const;
export type Behavior = typeof behaviors[number];
export const ratePresets = ['balanced', 'a-cheaper', 'b-cheaper', 'tie'] as const;

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export const searchSchema = z.object({
  city: z.string().trim().min(2, 'Enter a city name.').max(80),
  checkIn: z.string().refine(validDate, 'Enter a valid check-in date.'),
  checkOut: z.string().refine(validDate, 'Enter a valid check-out date.'),
  simulation: z.object({
    A: z.enum(behaviors).default('normal'),
    B: z.enum(behaviors).default('normal'),
    rates: z.enum(ratePresets).default('balanced'),
  }).default({ A: 'normal', B: 'normal', rates: 'balanced' }),
}).refine(({checkIn, checkOut}) => checkIn < checkOut, {
  message: 'Check-out must be after check-in.', path: ['checkOut'],
});

export type SearchInput = z.infer<typeof searchSchema>;
export const hotelSchema = z.object({
  hotelId: z.string().min(1),
  name: z.string().min(1),
  price: z.number().finite().nonnegative(),
});
export const hotelsSchema = z.array(hotelSchema);
export type Hotel = z.infer<typeof hotelSchema>;
export type Offer = Hotel & { supplier: Supplier };
export type SupplierReport =
  | { supplier: Supplier; status: 'success' | 'empty'; hotels: Hotel[]; attempts: number }
  | { supplier: Supplier; status: 'timeout' | 'error'; message: string };
export type SearchResult = {
  outcome: 'found' | 'no_hotels';
  best: Offer | null;
  reports: SupplierReport[];
  partial: boolean;
};
export type ApiError = { error: { code: string; message: string; reports?: SupplierReport[] } };
