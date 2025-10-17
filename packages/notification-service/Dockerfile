FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/notification-service/package*.json ./packages/notification-service/

RUN npm install

COPY packages/shared ./packages/shared
COPY packages/notification-service ./packages/notification-service
COPY tsconfig.json ./

RUN npm run build -w @fuelshield/shared
RUN npm run build -w @fuelshield/notification-service

FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/packages/notification-service/dist ./dist
COPY --from=builder /app/packages/notification-service/package*.json ./

RUN npm install --production

EXPOSE 8084

CMD ["node", "dist/index.js"]
