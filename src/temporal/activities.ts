import { Context, ApplicationFailure } from '@temporalio/activity';
import { hotelsSchema, type SearchInput, type Supplier, type Hotel } from '../shared/contracts';

export interface SupplierResponse {
  hotels: Hotel[];
  attempts: number;
}

export function createActivities(baseUrl: string) {
  return {
    async fetchSupplier(supplier: Supplier, input: SearchInput): Promise<SupplierResponse> {
      const context = Context.current();
      const query = new URLSearchParams({
        city: input.city, checkIn: input.checkIn, checkOut: input.checkOut,
        behavior: input.simulation[supplier], rates: input.simulation.rates,
      });
      const requestUrl = new URL('/supplier' + supplier + '/hotels?' + query, baseUrl);
      const attempt = context.info.attempt;
      context.heartbeat();
      const heartbeats = setInterval(() => context.heartbeat(), 200);
      try {
        const response = await fetch(requestUrl, {
          headers: { 'x-supplier-attempt': String(attempt) },
          signal: context.cancellationSignal,
        });
        if (!response.ok) {
          // Retry transient errors only; invalid requests won't improve by repeating them.
          await response.body?.cancel();
          if (response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429) {
            throw ApplicationFailure.nonRetryable('Supplier rejected the request', 'SupplierRequestRejected');
          }
          throw ApplicationFailure.retryable('Supplier HTTP ' + response.status, 'SupplierUnavailable');
        }
        const parsed = hotelsSchema.safeParse(await response.json());
        if (!parsed.success) throw ApplicationFailure.nonRetryable('Malformed supplier response', 'InvalidSupplierResponse');
        return { hotels: parsed.data, attempts: attempt };
      } catch (error) {
        if (context.cancellationSignal.aborted) throw context.cancellationSignal.reason;
        throw error;
      } finally {
        clearInterval(heartbeats);
      }
    },
  };
}
export type HotelActivities = ReturnType<typeof createActivities>;
