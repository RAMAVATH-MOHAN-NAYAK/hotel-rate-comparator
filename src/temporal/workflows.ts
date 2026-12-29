import { ActivityCancellationType, ActivityFailure, ApplicationFailure, CancellationScope, isCancellation, proxyActivities } from '@temporalio/workflow';
import type { HotelActivities } from './activities';
import type { SearchInput, SearchResult, Supplier, SupplierReport } from '../shared/contracts';
import { compareReports } from '../shared/compare';

export const SUPPLIER_BUDGET_MS = 5_000;

const { fetchSupplier } = proxyActivities<HotelActivities>({
  startToCloseTimeout: '10 seconds',
  scheduleToCloseTimeout: '12 seconds',
  heartbeatTimeout: '2 seconds',
  cancellationType: ActivityCancellationType.WAIT_CANCELLATION_COMPLETED,
  retry: {
    maximumAttempts: 3,
    initialInterval: '200 milliseconds',
    backoffCoefficient: 2,
    maximumInterval: '800 milliseconds',
  },
});

async function loadSupplier(supplier: Supplier, input: SearchInput): Promise<SupplierReport> {
  const parent = CancellationScope.current();
  try {
    const { hotels, attempts } = await CancellationScope.withTimeout(
      SUPPLIER_BUDGET_MS, () => fetchSupplier(supplier, input),
    );
    return { supplier, status: hotels.length ? 'success' : 'empty', hotels, attempts };
  } catch (error) {
    if (parent.consideredCancelled) throw error;
    // This scope was canceled by its own five-second timer, not the client.
    if (isCancellation(error)) {
      return { supplier, status: 'timeout', message: 'Supplier exceeded the five-second search budget.' };
    }
    if (error instanceof ActivityFailure) {
      return { supplier, status: 'error', message: 'Supplier unavailable after its retry policy.' };
    }
    throw error;
  }
}

export async function searchHotels(input: SearchInput): Promise<SearchResult> {
  const reports = await Promise.all([loadSupplier('A', input), loadSupplier('B', input)]);
  // A client cancellation must not produce a misleading successful partial result.
  if (CancellationScope.current().consideredCancelled) {
    await CancellationScope.current().cancelRequested;
  }
  if (reports.every(report => report.status === 'error' || report.status === 'timeout')) {
    throw ApplicationFailure.nonRetryable('Both hotel suppliers are unavailable. Please try again.', 'SuppliersUnavailable', reports);
  }
  return compareReports(reports);
}
