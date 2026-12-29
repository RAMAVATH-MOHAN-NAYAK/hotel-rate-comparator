import 'dotenv/config';
import { NativeConnection, Worker } from '@temporalio/worker';
import { createActivities } from './activities';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

async function main() {
  const connection = await NativeConnection.connect({ address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233' });
  try {
    const bundle = join(__dirname, 'workflow-bundle.js');
    const worker = await Worker.create({
      connection,
      namespace: process.env.TEMPORAL_NAMESPACE ?? 'default',
      taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? 'hotel-search',
      ...(existsSync(bundle) ? { workflowBundle: { codePath: bundle } } : { workflowsPath: require.resolve('./workflows') }),
      activities: createActivities(process.env.SUPPLIER_BASE_URL ?? 'http://localhost:3002'),
      workflowThreadPoolSize: 1,
      maxCachedWorkflows: 32,
      maxConcurrentWorkflowTaskExecutions: 8,
      maxConcurrentActivityTaskExecutions: 16,
      maxHeartbeatThrottleInterval: '250 milliseconds',
      shutdownGraceTime: '10 seconds',
    });
    await worker.run();
  } finally {
    await connection.close();
  }
}
main().catch(error => { console.error('Temporal worker failed:', error); process.exitCode = 1; });
