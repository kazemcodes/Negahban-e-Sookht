FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/api-gateway/package*.json ./packages/api-gateway/

# Install dependencies
RUN npm install

# Copy source code
COPY packages/shared ./packages/shared
COPY packages/api-gateway ./packages/api-gateway
COPY tsconfig.json ./

# Build
RUN npm run build -w @fuelshield/shared
RUN npm run build -w @fuelshield/api-gateway

# Production image
FROM node:18-alpine

WORKDIR /app

# Copy built files
COPY --from=builder /app/packages/api-gateway/dist ./dist
COPY --from=builder /app/packages/api-gateway/package*.json ./

# Install production dependencies only
RUN npm install --production

EXPOSE 8080

CMD ["node", "dist/index.js"]
