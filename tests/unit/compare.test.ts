import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareReports } from '../../src/shared/compare';
import { searchSchema, type SupplierReport, type Supplier } from '../../src/shared/contracts';
const report = (supplier: Supplier, prices: number[]): SupplierReport => ({
  supplier, status: prices.length ? 'success' : 'empty', attempts: 1,
  hotels: prices.map((price, i) => ({ hotelId: String(i), name: 'Hotel ' + i, price }))
});
test('selects cheapest across all hotels from both suppliers', () => {
  const result = compareReports([report('A', [99, 40]), report('B', [50, 60])]);
  assert.deepEqual(result.best, { hotelId: '1', name: 'Hotel 1', price: 40, supplier: 'A' });
});
test('equal prices prefer A even when B is listed first; then hotel ID', () => {
  const result = compareReports([report('B', [80]), report('A', [80, 80])]);
  assert.equal(result.best?.supplier, 'A');
  assert.equal(result.best?.hotelId, '0');
});
test('empty suppliers return no hotels and partial results are flagged', () => {
  assert.equal(compareReports([report('A', []), report('B', [])]).outcome, 'no_hotels');
  const partial = compareReports([report('A', [80]), {supplier:'B', status:'error', message:'Unavailable'}]);
  assert.equal(partial.partial, true);
  assert.equal(partial.best?.supplier, 'A');
});
test('checks city, calendar validity and date ordering', () => {
  const valid = { city:'  Goa  ', checkIn:'2027-02-28', checkOut:'2027-03-02' };
  assert.equal(searchSchema.parse(valid).city, 'Goa');
  assert.equal(searchSchema.safeParse({...valid, checkIn:'2027-02-29'}).success,false);
  assert.equal(searchSchema.safeParse({...valid, checkOut:valid.checkIn}).success,false);
  assert.equal(searchSchema.safeParse({...valid, city:' '}).success,false);
});
