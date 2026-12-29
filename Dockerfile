# Imagen de producción (AWS). Las NEXT_PUBLIC_* quedan fijas al compilar: si cambia una, hay que volver a compilar.
FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
# Trae también .env.production, que arma el workflow con las variables públicas.
COPY . .
RUN npm run build

FROM node:24-alpine
# HOSTNAME: Docker le pone el id del contenedor y Next escucharía solo ahí.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
CMD ["node", "server.js"]
