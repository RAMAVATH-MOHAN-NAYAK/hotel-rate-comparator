import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { addCalendarDays, bookingToday } from '../../src/shared/dates';
import { createSupplierApp } from '../../src/server/mock-suppliers';
test('mock HTTP endpoints provide reproducible rates, errors, empties and retry behavior', async () => {
  const server = createSupplierApp().listen(0);
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = 'http://localhost:' + address.port;
  const today = bookingToday();
  const query = 'city=Goa&checkIn='+addCalendarDays(today,1)+'&checkOut='+addCalendarDays(today,3)+'&rates=a-cheaper';
  try {
    const a = await fetch(url+'/supplierA/hotels?'+query).then(r => r.json());
    const b = await fetch(url+'/supplierB/hotels?'+query).then(r => r.json());
    assert.equal(a[0].price,160);
    assert.equal(b[0].price,210);
    assert.deepEqual(await fetch(url+'/supplierA/hotels?'+query+'&behavior=empty').then(r=>r.json()),[]);
    assert.equal((await fetch(url+'/supplierA/hotels?'+query+'&behavior=error')).status,503);
    assert.equal((await fetch(url+'/supplierA/hotels?'+query+'&behavior=retry-twice',{headers:{'x-supplier-attempt':'2'}})).status,503);
    assert.equal((await fetch(url+'/supplierA/hotels?'+query+'&behavior=retry-twice',{headers:{'x-supplier-attempt':'3'}})).status,200);
    assert.equal((await fetch(url+'/supplierA/hotels')).status,400);
    assert.equal((await fetch(url+'/supplierB/hotels?city=Goa&checkIn='+addCalendarDays(today,-2)+'&checkOut='+addCalendarDays(today,-1))).status,400);
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});
