FROM node:22-alpine AS base
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

# 開発用ステージ（ホットリロード対応）
FROM base AS dev
RUN apk add --no-cache git
ENV NODE_ENV=development
ENV PORT=8080
# server.js は K_SERVICE が設定されている場合に 0.0.0.0 で待ち受ける
ENV K_SERVICE=docker-dev

COPY . .

EXPOSE 5173 8080
CMD ["sh", "-c", "node --watch server.js & exec npm run dev -- --host 0.0.0.0"]

# 本番ビルド用ステージ
FROM base AS build
COPY . .
RUN npm run build

# 本番実行用ステージ
FROM node:22-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
ENV K_SERVICE=docker-prod

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY server.js ./
COPY --from=build /app/dist ./dist

EXPOSE 8080
CMD ["npm", "start"]
