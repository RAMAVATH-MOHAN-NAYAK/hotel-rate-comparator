# Pin the CLI to the version used in the verified Temporal workflow tests.
FROM temporalio/temporal:1.11.0 AS temporal
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3001
COPY --from=temporal /usr/local/bin/temporal /usr/local/bin/temporal
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/dist-server ./dist-server
COPY --chown=node:node scripts/start-demo.sh ./scripts/start-demo.sh
USER node
EXPOSE 3001
CMD ["bash", "scripts/start-demo.sh"]
