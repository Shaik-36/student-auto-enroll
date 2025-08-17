# ---------- Build stage (dev deps) ----------
FROM mcr.microsoft.com/playwright:v1.46.0-jammy AS builder
WORKDIR /app

# Prevent postinstall from re-downloading browsers (already in base image)
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Install deps with lockfile (commit package-lock.json first)
COPY package*.json ./
RUN npm ci

# Build
COPY . .
RUN npm run build

# ---------- Runtime stage (prod deps only) ----------
FROM mcr.microsoft.com/playwright:v1.46.0-jammy
WORKDIR /app

# Same env so Playwright uses baked-in browsers
ENV NODE_ENV=production \
    PLAYWRIGHT_HEADLESS=true \
    LOG_LEVEL=info \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Only what we need at runtime
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./

# Install prod deps only (no dev)
RUN npm ci --omit=dev --ignore-scripts

# Use non-root user provided by Playwright image
USER pwuser

# Background workers don't need a port
CMD ["node", "dist/index.js"]
