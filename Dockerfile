FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN VITE_APP_MODE=public-mystery npm run build
RUN ./node_modules/.bin/esbuild server/index.ts --bundle --platform=node --packages=external --format=esm --minify-syntax --define:process.env.SERVER_MODE='"public-mystery"' --outfile=build/server/index.js

RUN ! grep -Eq 'agentWatcher|hqServices|McpHttp|HqBridge|[.]claude/projects|[.]codex/sessions' build/server/index.js
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production SERVER_MODE=public-mystery PORT=8787 HOST=0.0.0.0
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/build/server/index.js ./server/index.js
USER node
EXPOSE 8787
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8787/healthz || exit 1
CMD ["node", "server/index.js"]
