const { bundleWorkflowCode } = require('@temporalio/worker');
const { writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');

async function main() {
  const bundle = await bundleWorkflowCode({ workflowsPath: require.resolve('../dist-server/temporal/workflows') });
  await writeFile(resolve('dist-server/temporal/workflow-bundle.js'), bundle.code);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
