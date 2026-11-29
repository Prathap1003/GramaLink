const env = require('./config/env');
const app = require('./app');
const prisma = require('./config/prisma');

let server = null;

async function start() {
  if (typeof prisma.ensureDevelopmentDatabaseOrFallback === 'function') {
    await prisma.ensureDevelopmentDatabaseOrFallback();
  }

  server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`GramaLink server running on http://0.0.0.0:${env.PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  if (!server) {
    process.exit(0);
    return;
  }
  server.close(async () => {
    if (typeof prisma.$disconnect === 'function') {
      await prisma.$disconnect();
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  console.error('Failed to start GramaLink server:', err);
  process.exit(1);
});
