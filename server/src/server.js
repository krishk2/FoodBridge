import http from 'node:http';
import { createApp } from './app.js';
import { connectDB, closeDB } from './config/db.js';
import { env } from './config/env.js';
import { initSocket } from './socket.js';

try {
  await connectDB();
} catch (err) {
  console.error('\n[FoodBridge] Failed to connect to MongoDB.');
  console.error(`Reason: ${err.message}`);
  console.error('Tip: Start MongoDB with "docker compose up -d", set MONGODB_URI in server/.env, or run demo mode with USE_IN_MEMORY_DB=true.\n');
  process.exit(1);
}

if (env.memory) {
  const { seed } = await import('./seeds/seed.js');
  await seed();
}

const app = createApp();
const server = http.createServer(app);
initSocket(server);

server.listen(env.port, () => {
  console.log(`FoodBridge API & Socket.io listening on http://localhost:${env.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    server.close();
    await closeDB();
    process.exit(0);
  });
}

process.on('unhandledRejection', (err) => {
  console.error('[FoodBridge UnhandledRejection]', err);
});

process.on('uncaughtException', (err) => {
  console.error('[FoodBridge UncaughtException]', err);
  process.exit(1);
});
