const env = require('./config/env');
const app = require('./app');
const prisma = require('./config/prisma');

const server = app.listen(env.PORT, () => {
  console.log(`GramaLink backend running on http://localhost:${env.PORT}`);
});

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
