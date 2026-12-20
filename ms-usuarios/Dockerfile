# ------------------------------------------------------------------
# Imagen Docker de ms-usuarios (puerto 8081)
# Etapa 1: compila el jar con Maven (imagen oficial; las pruebas corren en el pipeline)
# Etapa 2: imagen final solo con el JRE y el jar
#
# El Wallet y oracle.properties NO van en la imagen: docker-compose monta
# la carpeta config/ en /app/config al arrancar. Como el microservicio se
# ejecuta desde /app/servicio, la ruta ../config del application.properties
# funciona igual que en el PC.
# ------------------------------------------------------------------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml ./
RUN mvn -B -q dependency:go-offline || true
COPY src src
RUN mvn -B -DskipTests package && cp target/*.jar app.jar

FROM eclipse-temurin:21-jre
LABEL org.opencontainers.image.source=https://github.com/Jedicito/DSY2205_Foro
LABEL org.opencontainers.image.description="TecnoForo - ms-usuarios"
WORKDIR /app/servicio
COPY --from=build /src/app.jar app.jar
ENV JAVA_OPTS="-Xmx512m"
EXPOSE 8081
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
