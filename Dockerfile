# Mailslot as a small container. Settings come from environment variables (see .env.example).
FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY src ./src
ENV NODE_ENV=production PORT=8787
EXPOSE 8787
USER node
CMD ["node", "server.mjs"]
