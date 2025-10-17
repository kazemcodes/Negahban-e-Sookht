FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/user-service/package*.json ./packages/user-service/

RUN npm install

COPY packages/shared ./packages/shared
COPY packages/user-service ./packages/user-service
COPY tsconfig.json ./

RUN npm run build -w @fuelshield/shared
RUN npm run build -w @fuelshield/user-service

FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/packages/user-service/dist ./dist
COPY --from=builder /app/packages/user-service/package*.json ./

RUN npm install --production

EXPOSE 8085

CMD ["node", "dist/index.js"]
