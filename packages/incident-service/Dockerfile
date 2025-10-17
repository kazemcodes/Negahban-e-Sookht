FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/incident-service/package*.json ./packages/incident-service/

RUN npm install

COPY packages/shared ./packages/shared
COPY packages/incident-service ./packages/incident-service
COPY tsconfig.json ./

RUN npm run build -w @fuelshield/shared
RUN npm run build -w @fuelshield/incident-service

FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/packages/incident-service/dist ./dist
COPY --from=builder /app/packages/incident-service/package*.json ./

RUN npm install --production

EXPOSE 8082

CMD ["node", "dist/index.js"]
