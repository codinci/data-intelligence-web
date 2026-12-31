# The browser tests, against the server that a production build has.
ARG VERSION
FROM mcr.microsoft.com/playwright:v${VERSION}-noble
WORKDIR /opt/web
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
