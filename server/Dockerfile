# syntax=docker/dockerfile:1.4
# Medusa commerce backend — production-ish image for docker compose.
FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update -qq \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json .npmrc ./

RUN --mount=type=cache,target=/root/.npm \
  npm ci --no-audit --no-fund

COPY medusa-config.ts tsconfig.json ./
COPY src ./src
COPY static/uploads/.gitkeep static/uploads/.gitkeep

# Admin UI bakes the backend URL at build time (Vite / Medusa admin).
ARG MEDUSA_BACKEND_URL=https://xn--80aimpg.xn--k1aecbo.xn--p1ai
ARG VITE_BACKEND_URL=https://xn--80aimpg.xn--k1aecbo.xn--p1ai
ARG STOREFRONT_URL=https://xn--k1aecbo.xn--p1ai
ENV MEDUSA_BACKEND_URL=$MEDUSA_BACKEND_URL \
    VITE_BACKEND_URL=$VITE_BACKEND_URL \
    STOREFRONT_URL=$STOREFRONT_URL

# Keep CLI scripts and Admin extensions. The local Compose override runs Medusa
# in development mode, where Vite reads `src/admin` at runtime.
RUN cp -r src/scripts /tmp/handles-scripts \
  && cp -r src/admin /tmp/handles-admin \
  && cp -r src/modules/handles-catalog /tmp/handles-catalog \
  && cp -r src/modules/checkout-setup /tmp/handles-checkout-setup   && cp -r src/modules/loyalty /tmp/handles-loyalty

RUN npm run build \
  && cp .medusa/server/medusa-config.js medusa-config.js \
  && mkdir -p public/admin \
  && cp -r .medusa/server/public/admin/. public/admin/ \
  && rm -rf src \
  && mv .medusa/server/src src \
  && mkdir -p src/scripts \
  && cp -r /tmp/handles-scripts/. src/scripts/ \
  && mkdir -p src/admin \
  && cp -r /tmp/handles-admin/. src/admin/ \
  && mkdir -p src/modules/checkout-setup \
  && cp -r /tmp/handles-checkout-setup/. src/modules/checkout-setup/   && mkdir -p src/modules/loyalty   && cp -r /tmp/handles-loyalty/. src/modules/loyalty/ \
  && cp -r /tmp/handles-catalog/. src/modules/handles-catalog/ \
  && mkdir -p .medusa/client/src/admin \
  && cp -r /tmp/handles-admin/. .medusa/client/src/admin/ \
  && mkdir -p .medusa/client/src/modules/handles-catalog \
  && cp -r /tmp/handles-catalog/. .medusa/client/src/modules/handles-catalog/

ENV NODE_ENV=production

EXPOSE 9000

CMD ["sh", "-c", "npx medusa db:migrate && npx medusa exec ./src/scripts/seed-checkout.ts && npm run start"]
