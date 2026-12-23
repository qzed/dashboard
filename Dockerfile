FROM node:26-alpine AS base

# ---- install dependencies ----------------------------------------------------

FROM base AS deps
WORKDIR /app

# keep in sync with "packageManager" in package.json
RUN npm install -g pnpm@12.30.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --no-runtime

# ---- build source ------------------------------------------------------------

FROM deps AS builder

COPY . .

ENV NEXT_TELEMETRY_DISABLED 1

RUN pnpm build

# ---- build image -------------------------------------------------------------

FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

# used for suspending hosts
RUN apk add --no-cache openssh-client-default

RUN mkdir ./.next
RUN chown node:node ./.next

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

USER node

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD [ "node", "server.js" ]
