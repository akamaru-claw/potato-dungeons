FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json ./
COPY node_modules/ws ./node_modules/ws
COPY shared ./shared
COPY server ./server
COPY dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "--max-old-space-size=160", "server/index.js"]
