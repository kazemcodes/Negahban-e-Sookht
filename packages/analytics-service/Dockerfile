FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/analytics-service/package*.json ./packages/analytics-service/

RUN npm install

COPY packages/shared ./packages/shared
COPY packages/analytics-service ./packages/analytics-service
COPY tsconfig.json ./

RUN npm run build -w @fuelshield/shared
RUN npm run build -w @fuelshield/analytics-service

FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/packages/analytics-service/dist ./dist
COPY --from=builder /app/packages/analytics-service/package*.json ./
COPY --from=builder /app/packages/shared/dist ./node_modules/@fuelshield/shared/dist
COPY --from=builder /app/packages/shared/package.json ./node_modules/@fuelshield/shared/

RUN npm install --production

EXPOSE 3004

CMD ["node", "dist/index.js"]
