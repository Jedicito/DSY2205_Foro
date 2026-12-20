# ------------------------------------------------------------------
# Imagen Docker del frontend TecnoForo
# Etapa 1: compila Angular (ng build, configuración de producción)
# Etapa 2: nginx sirve la aplicación y reenvía /api/** a cada microservicio
#          (cumple el mismo papel que proxy.conf.json en desarrollo)
# ------------------------------------------------------------------
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build

FROM nginx:alpine
LABEL org.opencontainers.image.source=https://github.com/Jedicito/DSY2205_Foro
LABEL org.opencontainers.image.description="TecnoForo - frontend Angular + nginx"
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/foro-web/browser /usr/share/nginx/html
EXPOSE 80
