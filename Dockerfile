# syntax=docker/dockerfile:1
FROM node:24-alpine AS base
WORKDIR /opt/web
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS packages
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Everything the checks need. Never deploy this target.
FROM packages AS dev
COPY . .
CMD ["npm", "run", "dev"]

FROM dev AS build
RUN npm run build

FROM base AS prod
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /opt/web/.next/standalone ./
COPY --from=build /opt/web/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
