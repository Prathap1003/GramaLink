const path = require('path');
const { spawnSync } = require('child_process');
const { loadProjectEnv } = require('../src/config/loadEnv');

const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');

loadProjectEnv();

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node scripts/run-prisma.js <prisma-args...>');
  process.exit(1);
}

let prismaCliEntry = null;
try {
  const prismaPkgPath = require.resolve('prisma/package.json', {
    paths: [backendDir, rootDir],
  });
  const prismaPkg = require(prismaPkgPath);
  const binRel = typeof prismaPkg.bin === 'string' ? prismaPkg.bin : prismaPkg.bin?.prisma;
  if (binRel) {
    prismaCliEntry = path.resolve(path.dirname(prismaPkgPath), binRel);
  }
} catch {
  prismaCliEntry = null;
}

const result = prismaCliEntry
  ? spawnSync(process.execPath, [prismaCliEntry, ...args], {
      cwd: backendDir,
      stdio: 'inherit',
      env: process.env,
    })
  : spawnSync('npx', ['--no-install', 'prisma', ...args], {
      cwd: backendDir,
      stdio: 'inherit',
      env: process.env,
      shell: process.platform === 'win32',
    });

if (result.error) {
  console.error('Failed to run Prisma CLI:', result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
