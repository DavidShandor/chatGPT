FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY . .
RUN npm run build

FROM alpine AS out
WORKDIR /out
COPY --from=builder /app/manifest.json .
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
