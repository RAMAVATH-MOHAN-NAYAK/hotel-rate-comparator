import 'dotenv/config';
import { createSupplierApp } from './mock-suppliers';
const port = Number(process.env.SUPPLIER_PORT ?? 3002);
const server = createSupplierApp().listen(port, () => console.log('Mock suppliers listening on port', port));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close());
}
