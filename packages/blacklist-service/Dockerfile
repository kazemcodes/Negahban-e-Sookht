FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/blacklist-service/package*.json ./packages/blacklist-service/

RUN npm install

COPY packages/shared ./packages/shared
COPY packages/blacklist-service ./packages/blacklist-service
COPY tsconfig.json ./

RUN npm run build -w @fuelshield/shared
RUN npm run build -w @fuelshield/blacklist-service

FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/packages/blacklist-service/dist ./dist
COPY --from=builder /app/packages/blacklist-service/package*.json ./

RUN npm install --production

EXPOSE 8081

CMD ["node", "dist/index.js"]
