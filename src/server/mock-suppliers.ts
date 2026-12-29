import express from 'express';
import { z } from 'zod';
import { behaviors, ratePresets, searchSchema, type Hotel, type Supplier } from '../shared/contracts';

const querySchema = z.object({
  city: z.string(), checkIn: z.string(), checkOut: z.string(),
  behavior: z.enum(behaviors).default('normal'),
  rates: z.enum(ratePresets).default('balanced'),
});

export function mockHotels(supplier: Supplier, city: string, checkIn: string, checkOut: string, preset: typeof ratePresets[number]): Hotel[] {
  const nights = (Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000;
  const offset = [...city.toLowerCase()].reduce((acc, c) => (acc + c.codePointAt(0)!) % 20, 0);
  const base = preset === 'a-cheaper' ? (supplier === 'A' ? 80 : 105)
    : preset === 'b-cheaper' ? (supplier === 'B' ? 80 : 105)
    : preset === 'tie' ? 90 : (supplier === 'A' ? 92 : 85) + offset;
  const displayCity = city.charAt(0).toUpperCase() + city.slice(1);
  return [
    { hotelId: 'central', name: displayCity + ' Central Hotel', price: base * nights },
    { hotelId: 'park', name: displayCity + ' Park Residence', price: (base + 19) * nights },
    { hotelId: 'terrace', name: displayCity + ' Terrace Suites', price: (base + 42) * nights },
  ];
}

export function createSupplierApp() {
  const app = express();
  app.disable('x-powered-by');
  for (const supplier of ['A', 'B'] as const) {
    app.get('/supplier' + supplier + '/hotels', (req, res) => {
      const query = querySchema.safeParse(req.query);
      if (!query.success || !searchSchema.safeParse(query.data).success) {
        res.status(400).json({ error: 'Invalid search query' });
        return;
      }
      const { city, checkIn, checkOut, behavior, rates } = query.data;
      const attempt = Number(req.get('x-supplier-attempt') ?? '1');
      if (!Number.isSafeInteger(attempt) || attempt < 1) {
        res.status(400).json({error: 'Invalid attempt'});
        return;
      }

      const delay = behavior === 'slow' ? 8_000 : behavior === 'timeout' ? 30_000 : (supplier === 'A' ? 250 : 400);
      const timer = setTimeout(() => {
        if (behavior === 'error' || (behavior === 'retry-twice' && attempt < 3)) {
          res.status(503).json({ error: 'Simulated supplier outage' });
        } else if (behavior === 'empty') {
          res.json([]);
        } else {
          res.json(mockHotels(supplier, city, checkIn, checkOut, rates));
        }
      }, delay);
      // An aborted activity closes the socket; stop its simulated work too.
      res.once('close', () => clearTimeout(timer));
    });
  }
  app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  return app;
}
