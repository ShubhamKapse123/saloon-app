FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
COPY client/package*.json client/
RUN npm install --omit=dev && npm --prefix client install
COPY . .
RUN npm --prefix client run build

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/saloon.db
COPY package*.json ./
RUN npm install --omit=dev
COPY server server
COPY --from=build /app/client/dist client/dist
VOLUME /data
EXPOSE 3000
CMD ["node", "server/index.js"]
