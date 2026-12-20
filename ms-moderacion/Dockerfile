# ------------------------------------------------------------------
# Imagen Docker de ms-moderacion (puerto 8083)
# Etapa 1: compila el jar con el Maven Wrapper (las pruebas corren en el pipeline)
# Etapa 2: imagen final solo con el JRE y el jar
#
# El Wallet y oracle.properties NO van en la imagen: docker-compose monta
# la carpeta config/ en /app/config al arrancar. Como el microservicio se
# ejecuta desde /app/servicio, la ruta ../config del application.properties
# funciona igual que en el PC.
# ------------------------------------------------------------------
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sh mvnw -B -q dependency:go-offline || true
COPY src src
RUN sh mvnw -B -q -DskipTests package && cp target/*.jar app.jar

FROM eclipse-temurin:21-jre
LABEL org.opencontainers.image.source=https://github.com/Jedicito/DSY2205_Foro
LABEL org.opencontainers.image.description="TecnoForo - ms-moderacion"
WORKDIR /app/servicio
COPY --from=build /src/app.jar app.jar
ENV JAVA_OPTS="-Xmx512m"
EXPOSE 8083
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
