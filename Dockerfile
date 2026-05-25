# syntax=docker/dockerfile:1

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# STAGE 1: Build & Bundling Environment
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FROM node:20-bookworm-slim AS builder

WORKDIR /usr/src/app

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy package descriptors
COPY package*.json ./

# Install standard dependencies (clean run)
RUN npm ci

# Copy codebase contents
COPY . .

# Run enterprise compilation & backend bundling script 
# (This transpiles client bundle into /dist and server code to /dist/server.cjs)
RUN npm run build

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# STAGE 2: Lightweight Zero-Footprint Production Runtime
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FROM node:20-bookworm-slim AS runner

WORKDIR /usr/src/app

ENV NODE_ENV=production
ENV PORT=3000

# Install production-only native packages safely
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Copy compiled enterprise dist outputs from the builder
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/firebase-applet-config.json ./firebase-applet-config.json

# Expose internal reverse proxy port
EXPOSE 3000

# Non-privileged runtime user isolation
USER node

# Execute optimized self-contained CommonJS bundled server
CMD ["node", "dist/server.cjs"]
