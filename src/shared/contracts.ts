import { z } from 'zod';
import { bookingToday, isCalendarDate } from './dates';

export const suppliers = ['A', 'B'] as const;
export type Supplier = typeof suppliers[number];
export const behaviors = ['normal', 'slow', 'timeout', 'empty', 'error', 'retry-twice'] as const;
export type Behavior = typeof behaviors[number];
export const ratePresets = ['balanced', 'a-cheaper', 'b-cheaper', 'tie'] as const;

export const searchSchema = z.object({
  city: z.string().trim().min(2, 'Enter a city name.').max(80),
  checkIn: z.string().refine(isCalendarDate, 'Enter a valid check-in date.'),
  checkOut: z.string().refine(isCalendarDate, 'Enter a valid check-out date.'),
  simulation: z.object({
    A: z.enum(behaviors).default('normal'),
    B: z.enum(behaviors).default('normal'),
    rates: z.enum(ratePresets).default('balanced'),
  }).default({ A: 'normal', B: 'normal', rates: 'balanced' }),
}).superRefine(({checkIn, checkOut}, ctx) => {
  const today = bookingToday();
  if (isCalendarDate(checkIn) && checkIn < today) {
    ctx.addIssue({code:'custom', path:['checkIn'], message:'Check-in cannot be in the past.'});
  }
  if (isCalendarDate(checkOut) && checkOut < today) {
    ctx.addIssue({code:'custom', path:['checkOut'], message:'Check-out cannot be in the past.'});
  }
  if (isCalendarDate(checkIn) && isCalendarDate(checkOut) && checkOut <= checkIn) {
    ctx.addIssue({code:'custom', path:['checkOut'], message:'Check-out must be after check-in.'});
  }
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
