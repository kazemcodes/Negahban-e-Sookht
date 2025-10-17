FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/edge/package*.json ./packages/edge/

# Install dependencies
RUN npm install

# Copy source code
COPY packages/shared ./packages/shared
COPY packages/edge ./packages/edge
COPY tsconfig.json ./

# Build
RUN npm run build -w @fuelshield/shared
RUN npm run build -w @fuelshield/edge

# Production image
FROM node:18-alpine

WORKDIR /app

# Copy built files
COPY --from=builder /app/packages/edge/dist ./dist
COPY --from=builder /app/packages/edge/package*.json ./

# Install production dependencies only
RUN npm install --production

CMD ["node", "dist/index.js"]
