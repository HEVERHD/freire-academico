# Imagen para Cloud Run (o cualquier contenedor). Next.js "standalone": solo lo necesario para correr.
# Base fijada por versión y digest (amd64). Para actualizar: elegir una versión con 7+ días publicada.
FROM node:24.22.3-bookworm-slim@sha256:e0e989b967dacc279681ed81774b2ce9eeebbb0efb8e0c427573235bebf1eda1 AS construir
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# Sin scripts de instalación (embedded-postgres solo se usa en local); Prisma genera su cliente abajo.
RUN npm ci --ignore-scripts
COPY . .
RUN npx prisma generate && npx next build

FROM node:24.22.3-bookworm-slim@sha256:e0e989b967dacc279681ed81774b2ce9eeebbb0efb8e0c427573235bebf1eda1
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=8080
COPY --from=construir --chown=node:node /app/.next/standalone ./
COPY --from=construir --chown=node:node /app/.next/static ./.next/static
COPY --from=construir --chown=node:node /app/public ./public
# Sin root. Los secretos (DATABASE_URL, BETTER_AUTH_SECRET) llegan como variables desde Secret Manager.
USER node
EXPOSE 8080
CMD ["node", "server.js"]
