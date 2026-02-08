FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json ./
COPY shared/package.json ./shared/package.json
COPY server/package.json ./server/package.json
RUN npm install

FROM deps AS build
WORKDIR /app
COPY tsconfig.base.json ./
COPY shared ./shared
COPY server ./server
RUN npm run build --workspace @ringfall/shared
RUN npm run build --workspace @ringfall/server

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY shared/package.json ./shared/package.json
COPY server/package.json ./server/package.json
RUN npm install --omit=dev
COPY --from=build /app/shared/dist ./shared/dist
COPY --from=build /app/server/dist ./server/dist
EXPOSE 8080
CMD ["node", "server/dist/index.js"]
