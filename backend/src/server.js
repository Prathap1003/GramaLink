const env = require('./config/env');
const app = require('./app');
const prisma = require('./config/prisma');

const server = app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`GramaLink server running on http://0.0.0.0:${env.PORT}`);
});

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    if (typeof prisma.$disconnect === 'function') {
      await prisma.$disconnect();
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
