import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Context } from '@temporalio/activity';
import { WorkflowFailedError } from '@temporalio/client';
import { ApplicationFailure } from '@temporalio/common';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker, Runtime, DefaultLogger } from '@temporalio/worker';
import { createActivities } from '../../src/temporal/activities';
import { createSupplierApp } from '../../src/server/mock-suppliers';
import { createApiApp } from '../../src/server/api-app';
import { addCalendarDays, bookingToday } from '../../src/shared/dates';
import { searchSchema, type SearchInput, type SearchResult, type Behavior, type Supplier } from '../../src/shared/contracts';
import type { searchHotels } from '../../src/temporal/workflows';

const input = (A: Behavior = 'normal', B: Behavior = 'normal', rates: SearchInput['simulation']['rates'] = 'a-cheaper', city = 'Goa') =>
  searchSchema.parse({ city, checkIn: addCalendarDays(bookingToday(), 1), checkOut: addCalendarDays(bookingToday(), 3), simulation: { A, B, rates } });

async function until(predicate: () => boolean, limitMs = 4000) {
  const end = Date.now() + limitMs;
  while (!predicate()) {
    if (Date.now() >= end) throw new Error('Condition did not become true in time');
    await sleep(25);
  }
}

test('Hotel search — actual Temporal workflow and HTTP suppliers', {timeout: 120_000}, async t => {
  Runtime.install({logger: new DefaultLogger('WARN')});
  // Real-time server intentionally tests the five-second wall-clock cancellation budget.
  const env = await TestWorkflowEnvironment.createLocal({
    server: process.env.TEMPORAL_CLI_PATH ? { executable: {type:'existing-path', path:process.env.TEMPORAL_CLI_PATH} } : undefined,
  });
  const supplierServer = createSupplierApp().listen(0);
  await once(supplierServer,'listening');
  const address = supplierServer.address();
  assert.ok(address && typeof address !== 'string');
  const base = createActivities('http://localhost:' + address.port);
  const started = new Map<string, { id: string; suppliers: Set<Supplier> }>();
  const canceled = new Set<string>();
  const worker = await Worker.create({
    connection: env.nativeConnection,
    taskQueue: 'hotel-test',
    workflowsPath: require.resolve('../../src/temporal/workflows'),
    maxHeartbeatThrottleInterval: '250 milliseconds',
    activities: {
      async fetchSupplier(supplier: Supplier, search: SearchInput) {
        const ctx = Context.current();
        const record = started.get(search.city) ?? { id: ctx.info.workflowExecution!.workflowId, suppliers: new Set<Supplier>() };
        record.suppliers.add(supplier);
        started.set(search.city, record);
        try {
          return await base.fetchSupplier(supplier, search);
        } finally {
          if (ctx.cancellationSignal.aborted) canceled.add(search.city + ':' + supplier);
        }
      },
    },
  });
  const options = (search: SearchInput) => ({
    taskQueue:'hotel-test', workflowId:randomUUID(), args:[search] as [SearchInput], workflowExecutionTimeout:'20 seconds' as const,
  });
  const run = (search: SearchInput): Promise<SearchResult> => env.client.workflow.execute<typeof searchHotels>('searchHotels', options(search));

  const api = createApiApp(env.client,'hotel-test').listen(0);
  await once(api, 'listening');
  const apiAddress = api.address();
  assert.ok(apiAddress && typeof apiAddress !== 'string');
  const endpoint = 'http://localhost:' + apiAddress.port + '/api/search-hotels';
  const post = (body: unknown, signal?: AbortSignal) => fetch(endpoint, {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal,
  });
  try {
    await worker.runUntil(async () => {
      await t.test('A cheaper → A wins', async () => assert.equal((await run(input())).best?.supplier,'A'));
      await t.test('B cheaper → B wins', async () => assert.equal((await run(input('normal','normal','b-cheaper'))).best?.supplier,'B'));
      await t.test('tie → A wins', async () => assert.equal((await run(input('normal','normal','tie'))).best?.supplier,'A'));
      await t.test('A fails → B result and partial status', async () => {
        const r = await run(input('error'));
        assert.equal(r.best?.supplier,'B'); assert.equal(r.partial,true); assert.equal(r.reports[0].status,'error');
      });
      await t.test('both fail → typed workflow error', async () => {
        await assert.rejects(run(input('error','error')), (error:unknown) =>
          error instanceof WorkflowFailedError && error.cause instanceof ApplicationFailure && error.cause.type==='SuppliersUnavailable');
      });
      await t.test('one empty → available result', async () => {
        const r = await run(input('empty')); assert.equal(r.best?.supplier,'B'); assert.equal(r.reports[0].status,'empty'); assert.equal(r.partial,false);
      });
      await t.test('both empty → no hotels', async () => {
        const r = await run(input('empty','empty')); assert.equal(r.outcome,'no_hotels'); assert.equal(r.best,null);
      });
      await t.test('A exceeds five seconds → canceled; B wins, both requests started', async () => {
        const city = 'Slow City';
        const began = Date.now();
        const handle = await env.client.workflow.start<typeof searchHotels>('searchHotels',options(input('slow','normal','a-cheaper',city)));
        await until(() => started.get(city)?.suppliers.size === 2);
        assert.ok(Date.now()-began < 4000,'B started while A is still waiting');
        const r = await handle.result();
        assert.equal(r.best?.supplier,'B'); assert.equal(r.reports[0].status,'timeout');
        assert.ok(canceled.has(city+':A'),'Activity acknowledged cancellation');
        assert.ok(Date.now()-began < 8000,'Did not wait for slow supplier');
      });
      await t.test('A fails twice → succeeds on attempt three', async () => {
        const r = await run(input('retry-twice'));
        assert.equal(r.best?.supplier,'A');
        const a = r.reports[0]; assert.ok('attempts' in a); assert.equal(a.attempts,3);
      });
      await t.test('client cancellation stops the running workflow and both activities', async () => {
        const city = 'Cancel City';
        const handle = await env.client.workflow.start<typeof searchHotels>('searchHotels',options(input('timeout','timeout','tie',city)));
        await until(() => started.get(city)?.suppliers.size === 2);
        await handle.cancel();
        await assert.rejects(handle.result(), WorkflowFailedError);
        assert.equal((await handle.describe()).status.name,'CANCELLED');
        await until(() => canceled.has(city+':A') && canceled.has(city+':B'));
      });
      await t.test('API success, no hotels, supplier failure and validation', async () => {
        const valid = await post(input());
        assert.equal(valid.status,200); assert.equal((await valid.json()).best.supplier,'A');
        const empty = await post(input('empty','empty'));
        assert.equal(empty.status,200); assert.equal((await empty.json()).outcome,'no_hotels');
        const failed = await post(input('error','error'));
        assert.equal(failed.status,502); assert.equal((await failed.json()).error.code,'SUPPLIERS_UNAVAILABLE');
        assert.equal((await post({city:''})).status,400);
      });
      await t.test('expired stays are rejected before starting supplier work', async () => {
        const city = 'Expired Stay';
        const today = bookingToday();
        const response = await post({city,checkIn:addCalendarDays(today,-12),checkOut:addCalendarDays(today,-1)});
        assert.equal(response.status,400);
        const body = await response.json();
        assert.equal(body.error.code,'INVALID_INPUT');
        assert.equal(body.error.message,'Check-in cannot be in the past.');
        assert.equal(started.has(city),false);
        const sameDay = await post({city,checkIn:today,checkOut:today});
        assert.equal(sameDay.status,400);
        const valid = await post({city,checkIn:today,checkOut:addCalendarDays(today,1)});
        assert.equal(valid.status,200);
        assert.ok((await valid.json()).best);
      });
      await t.test('aborting the HTTP request cancels its actual Temporal workflow', async () => {
        const city = 'Disconnect City';
        const controller = new AbortController();
        const pending = post(input('slow','slow','tie',city),controller.signal);
        await until(() => started.get(city)?.suppliers.size === 2);
        controller.abort();
        await assert.rejects(pending, {name:'AbortError'});
        const handle = env.client.workflow.getHandle(started.get(city)!.id);
        await assert.rejects(handle.result(), WorkflowFailedError);
        assert.equal((await handle.describe()).status.name,'CANCELLED');
        await until(() => canceled.has(city+':A') && canceled.has(city+':B'));
      });
      await t.test('one empty and one unavailable → honest partial no-result', async () => {
        const r = await run(input('empty','error')); assert.equal(r.outcome,'no_hotels'); assert.equal(r.partial,true);
      });
    });
  } finally {
    api.closeAllConnections();
    supplierServer.closeAllConnections();
    await Promise.all([new Promise<void>(r=>api.close(()=>r())),new Promise<void>(r=>supplierServer.close(()=>r()))]);
    await env.teardown();
  }
});
