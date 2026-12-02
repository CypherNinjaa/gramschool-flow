import { app } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

async function startServer() {
  await connectDB(env.MONGODB_URI);

  const server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV },
      `GramSchool Flow API listening on http://localhost:${env.PORT}`
    );
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutting down server gracefully');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error({ err }, 'Failed to start GramSchool Flow API server');
  process.exit(1);
});
