import type { Offer, SearchResult, SupplierReport } from './contracts';

function comesBefore(a: Offer, b: Offer): boolean {
  if (a.price !== b.price) return a.price < b.price;
  if (a.supplier !== b.supplier) return a.supplier === 'A';
  return a.hotelId < b.hotelId;
}

export function compareReports(reports: SupplierReport[]): SearchResult {
  let best: Offer | null = null;
  for (const report of reports) {
    if (!('hotels' in report)) continue;
    for (const hotel of report.hotels) {
      const offer = { ...hotel, supplier: report.supplier };
      if (!best || comesBefore(offer, best)) best = offer;
    }
  }
  return {
    outcome: best ? 'found' : 'no_hotels', best, reports,
    partial: reports.some(r => r.status === 'error' || r.status === 'timeout'),
  };
}
