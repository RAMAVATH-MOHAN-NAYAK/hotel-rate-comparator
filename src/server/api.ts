import 'dotenv/config';
import { Client, Connection } from '@temporalio/client';
import { resolve } from 'node:path';
import { createApiApp } from './api-app';

async function main() {
  const connection = await Connection.connect({ address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233' });
  const client = new Client({ connection, namespace: process.env.TEMPORAL_NAMESPACE ?? 'default' });
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001);
  const server = createApiApp(client, process.env.TEMPORAL_TASK_QUEUE ?? 'hotel-search', resolve('dist'))
    .listen(port, () => console.log('Search API listening on port', port));
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => server.close(() => { void connection.close(); }));
  }
}
main().catch(error => { console.error('Search API failed:', error); process.exitCode = 1; });
