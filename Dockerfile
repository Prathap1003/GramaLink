# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS builder

WORKDIR /app

# OpenSSL is required by Prisma engines on Debian slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Copy workspace manifests, Prisma schema/scripts, and env loader required by root postinstall (prisma:generate)
COPY package.json ./
COPY frontend/package.json ./frontend/package.json
COPY backend/package.json ./backend/package.json
COPY backend/prisma ./backend/prisma
COPY backend/scripts ./backend/scripts
COPY backend/src/config/loadEnv.js ./backend/src/config/loadEnv.js

RUN npm install

# Copy remaining source files and build the frontend bundle
COPY frontend ./frontend
COPY backend ./backend
COPY firebase-applet-config.json ./firebase-applet-config.json

RUN npm run build:frontend

FROM node:24-bookworm-slim AS runner

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=development
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/frontend/package.json ./frontend/package.json
COPY --from=builder /app/frontend/dist ./frontend/dist
COPY --from=builder /app/backend ./backend

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["sh", "-c", "if [ -n \"$DATABASE_URL\" ]; then npm --workspace=backend run prisma:deploy; fi && exec node backend/src/server.js"]
