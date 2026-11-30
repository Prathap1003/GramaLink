const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

function isPlaceholderDatabaseUrl(url) {
  const value = String(url || '').trim();
  if (!value) return true;
  return (
    value.includes('<POSTGRES_PASSWORD>') ||
    value.includes('<PASSWORD>') ||
    /^postgresql:\/\/USER:PASSWORD@/i.test(value)
  );
}

function loadProjectEnv() {
  const backendDir = path.resolve(__dirname, '../..');
  const rootDir = path.resolve(backendDir, '..');

  // Load root .env first, then backend/.env fallback without overriding explicit process env vars
  for (const envPath of [path.join(rootDir, '.env'), path.join(backendDir, '.env')]) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, quiet: true });
    }
  }

  const pgUser = (process.env.POSTGRES_USER || '').trim();
  const pgPass = process.env.POSTGRES_PASSWORD || '';
  const pgDb = (process.env.POSTGRES_DB || '').trim();

  if (pgUser && pgPass && pgDb && isPlaceholderDatabaseUrl(process.env.DATABASE_URL)) {
    const pgHost = (process.env.POSTGRES_HOST || 'postgres').trim();
    const pgPort = (process.env.POSTGRES_PORT || '5432').trim();
    process.env.DATABASE_URL = `postgresql://${encodeURIComponent(pgUser)}:${encodeURIComponent(pgPass)}@${pgHost}:${pgPort}/${encodeURIComponent(pgDb)}?schema=public`;
  }
}

module.exports = {
  loadProjectEnv,
  isPlaceholderDatabaseUrl,
};
