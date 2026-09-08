# syntax=docker/dockerfile:1.4
# Next.js storefront — production image served with `next start`.
FROM node:22-bookworm-slim AS deps

WORKDIR /app

COPY package.json package-lock.json .npmrc ./

RUN --mount=type=cache,target=/root/.npm \
  npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=
ARG NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID=
ARG NEXT_PUBLIC_YANDEX_OAUTH_CLIENT_ID=
ARG NEXT_PUBLIC_VK_OAUTH_CLIENT_ID=

ENV NEXT_PUBLIC_MEDUSA_BACKEND_URL=${NEXT_PUBLIC_MEDUSA_BACKEND_URL}
ENV NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY}
ENV NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID=${NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID}
ENV NEXT_PUBLIC_YANDEX_OAUTH_CLIENT_ID=${NEXT_PUBLIC_YANDEX_OAUTH_CLIENT_ID}
ENV NEXT_PUBLIC_VK_OAUTH_CLIENT_ID=${NEXT_PUBLIC_VK_OAUTH_CLIENT_ID}

RUN npm run build

FROM node:22-bookworm-slim AS runner

WORKDIR /app

ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=
ARG NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID=
ARG NEXT_PUBLIC_YANDEX_OAUTH_CLIENT_ID=
ARG NEXT_PUBLIC_VK_OAUTH_CLIENT_ID=

ENV NODE_ENV=production
ENV NEXT_PUBLIC_MEDUSA_BACKEND_URL=${NEXT_PUBLIC_MEDUSA_BACKEND_URL}
ENV NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY}
ENV NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID=${NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID}
ENV NEXT_PUBLIC_YANDEX_OAUTH_CLIENT_ID=${NEXT_PUBLIC_YANDEX_OAUTH_CLIENT_ID}
ENV NEXT_PUBLIC_VK_OAUTH_CLIENT_ID=${NEXT_PUBLIC_VK_OAUTH_CLIENT_ID}

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY package.json package-lock.json .npmrc ./

RUN --mount=type=cache,target=/root/.npm \
  npm ci --omit=dev --no-audit --no-fund

COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder /app/next.config.mjs ./next.config.mjs

USER nextjs

EXPOSE 3000

ENV HOSTNAME=0.0.0.0
ENV PORT=3000

CMD ["npm", "run", "start"]
