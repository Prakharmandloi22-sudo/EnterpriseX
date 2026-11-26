import { app } from './app.js';
import { config } from './config/index.js';

const server = app.listen(config.port, () => {
  console.log(`[EnterpriseX Core ERP] running on http://localhost:${config.port}`);
  console.log(`[EnterpriseX Core ERP] API base URL: http://localhost:${config.port}${config.apiPrefix}`);
});

// Graceful Shutdown Handler
function gracefulShutdown(signal: string) {
  console.log(`[EnterpriseX] Received ${signal}. Commencing graceful drain...`);
  server.close(() => {
    console.log('[EnterpriseX] Closed remaining active connections. Exiting safely.');
    process.exit(0);
  });

  setTimeout(() => {
    console.error('[EnterpriseX] Forced shutdown due to timeout.');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
