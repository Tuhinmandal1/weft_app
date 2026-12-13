FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY server.js sms.js store.js test.js ./

ENV NODE_ENV=production
ENV PORT=3000
ENV TRUST_PROXY=1
ENV DATA_DIR=/app/data

RUN mkdir -p /app/data/avatars

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

CMD ["node", "server.js"]
