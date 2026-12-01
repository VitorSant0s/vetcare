# syntax=docker/dockerfile:1

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

COPY src src
RUN ./mvnw -B -DskipTests package

FROM eclipse-temurin:21-jre-alpine
RUN apk add --no-cache curl

WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
# O volume do SQLite é montado aqui; o diretório precisa pertencer ao usuário da app.
RUN mkdir -p /data && chown -R app:app /data
COPY --from=build /app/target/*.jar /app/app.jar
USER app

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
