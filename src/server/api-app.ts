import express from 'express';
import type { Client } from '@temporalio/client';
import { WorkflowFailedError } from '@temporalio/client';
import { ApplicationFailure } from '@temporalio/common';
import { randomUUID } from 'node:crypto';
import { searchSchema, type ApiError, type SearchResult, type SupplierReport } from '../shared/contracts';
import type { searchHotels } from '../temporal/workflows';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export function createApiApp(client: Client, taskQueue: string, webDist?: string) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  let activeSearches = 0;
  app.get('/api/health', (_req, res) => { res.json({ status: 'ok' }); });
  app.post('/api/search-hotels', async (req, res) => {
    const input = searchSchema.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ error: { code: 'INVALID_INPUT', message: input.error.issues[0]?.message ?? 'Invalid search.' } } satisfies ApiError);
      return;
    }

    // The unauthenticated demo is bounded; do not queue unlimited searches.
    if (activeSearches >= 16) {
      res.status(429).json({error:{code:'SEARCH_BUSY',message:'Search is busy. Please try again shortly.'}} satisfies ApiError);
      return;
    }
    activeSearches++;
    let handle: Awaited<ReturnType<typeof client.workflow.start<typeof searchHotels>>> | undefined;
    let disconnected = false;
    let cancelRequest: Promise<unknown> | undefined;
    const cancel = () => {
      if (handle && !cancelRequest) {
        cancelRequest = handle.cancel().catch(error => {
          // A concurrent completion can win the race with cancellation.
          console.warn('Could not cancel search', handle?.workflowId, error instanceof Error ? error.message : String(error));
        });
      }
    };
    const onClose = () => {
      if (!res.writableFinished) {
        disconnected = true;
        cancel();
      }
    };
    res.once('close', onClose);

    try {
      handle = await client.workflow.start<typeof searchHotels>('searchHotels', {
        workflowId: 'hotel-search-' + randomUUID(),
        taskQueue,
        args: [input.data],
        workflowExecutionTimeout: '20 seconds',
      });
      if (disconnected || res.destroyed) {
        cancel();
        await cancelRequest;
        return;
      }
      const result: SearchResult = await handle.result();
      if (!disconnected && !res.destroyed) res.json(result);
    } catch (error) {
      if (disconnected || res.destroyed) return;
      const failure = error instanceof WorkflowFailedError ? error.cause : error;
      if (failure instanceof ApplicationFailure && failure.type === 'SuppliersUnavailable') {
        res.status(502).json({
          error: { code: 'SUPPLIERS_UNAVAILABLE', message: failure.message,
            reports: failure.details?.[0] as SupplierReport[] | undefined },
        } satisfies ApiError);
      } else if (error instanceof WorkflowFailedError) {
        console.error('Hotel search workflow failed:', error);
        res.status(504).json({error: { code: 'SEARCH_INCOMPLETE', message: 'The search could not complete. Please try again.' }} satisfies ApiError);
      } else {
        console.error('Could not start hotel search:', error);
        res.status(503).json({error: { code: 'SEARCH_UNAVAILABLE', message: 'Search service is unavailable. Please try again.' }} satisfies ApiError);
      }
    } finally {
      activeSearches--;
      res.removeListener('close', onClose);
    }
  });

  // Production serves the same frontend origin; development uses Vite's API proxy.
  if (webDist && existsSync(resolve(webDist, 'index.html'))) {
    app.use(express.static(webDist));
    app.get('/', (_req, res) => res.sendFile(resolve(webDist, 'index.html')));
  }
  app.use((_req, res) => { res.status(404).json({error:{code:'NOT_FOUND',message:'Endpoint not found.'}}); });
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = (err as {status?:number}).status;
    res.status(status === 413 ? 413 : status === 400 ? 400 : 500).json({
      error: {code: status === 413 ? 'BODY_TOO_LARGE' : status === 400 ? 'INVALID_JSON' : 'INTERNAL_ERROR',
        message: status === 413 ? 'Search request is too large.' : status === 400 ? 'Malformed JSON request.' : 'Unexpected server error.'},
    } satisfies ApiError);
  });
  return app;
}
