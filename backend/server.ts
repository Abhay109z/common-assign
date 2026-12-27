import 'dotenv/config';
import { createApiApp } from './app.ts';
import { initDatabase } from './config/repository.ts';

const PORT = Number(process.env.PORT || 5000);

async function start() {
  const storageMode = await initDatabase();
  const app = createApiApp();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Commons API server listening on port ${PORT} (storage: ${storageMode})`);
  });
}

start().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
