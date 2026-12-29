import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addCalendarDays, bookingToday, isCalendarDate } from '../../src/shared/dates';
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
  const today = bookingToday();
  const valid = { city:'  Goa  ', checkIn:today, checkOut:addCalendarDays(today,2) };
  assert.equal(searchSchema.parse(valid).city, 'Goa');
  assert.equal(searchSchema.safeParse({...valid, checkIn:'2027-02-29'}).success,false);
  assert.equal(searchSchema.safeParse({...valid, checkOut:valid.checkIn}).success,false);
  assert.equal(searchSchema.safeParse({...valid, city:' '}).success,false);
});

test('rejects completed stays and allows a same-day check-in with a later check-out', () => {
  const today = bookingToday();
  const yesterday = addCalendarDays(today,-1);
  const tomorrow = addCalendarDays(today,1);
  const completed = searchSchema.safeParse({city:'Goa',checkIn:addCalendarDays(today,-12),checkOut:yesterday});
  assert.equal(completed.success,false);
  if (!completed.success) {
    assert.ok(completed.error.issues.some(issue=>issue.path[0]==='checkIn' && issue.message==='Check-in cannot be in the past.'));
    assert.ok(completed.error.issues.some(issue=>issue.path[0]==='checkOut' && issue.message==='Check-out cannot be in the past.'));
  }
  assert.equal(searchSchema.safeParse({city:'Goa',checkIn:yesterday,checkOut:tomorrow}).success,false);
  assert.equal(searchSchema.safeParse({city:'Goa',checkIn:today,checkOut:today}).success,false);
  assert.equal(searchSchema.safeParse({city:'Goa',checkIn:today,checkOut:tomorrow}).success,true);
  assert.equal(searchSchema.safeParse({city:'Goa',checkIn:tomorrow,checkOut:yesterday}).success,false);
});
test('uses the IST day boundary and calendar arithmetic across leap days and years', () => {
  assert.equal(bookingToday(new Date('2026-12-29T18:29:59Z')),'2026-12-29');
  assert.equal(bookingToday(new Date('2026-12-29T18:30:00Z')),'2026-12-30');
  assert.equal(addCalendarDays('2028-02-28',1),'2028-02-29');
  assert.equal(addCalendarDays('2026-12-31',1),'2027-01-01');
  assert.equal(isCalendarDate('2027-02-29'),false);
});
