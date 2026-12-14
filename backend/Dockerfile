# Build stage
FROM maven:3.9.8-eclipse-temurin-17 AS build
WORKDIR /build

COPY backend/pom.xml ./pom.xml
RUN mvn -B -q dependency:go-offline

COPY backend/src ./src
RUN mvn -B -q package -DskipTests

# Runtime stage
FROM eclipse-temurin:17-jre
WORKDIR /app

COPY --from=build /build/target/*.jar /app/app.jar
COPY data /app/data

ENV SERVER_PORT=8080 \
    SAMPLE_DATASET_PATH=/app/data/spareiq_sample_dataset.xlsx

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "java -Xmx384m -Dserver.port=${PORT:-8080} -jar /app/app.jar"]
