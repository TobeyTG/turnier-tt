# Build context is the repo root: docker build -f apps/ws/Dockerfile .
# The server has no dependencies, so the source is all it needs.
FROM docker.io/oven/bun:1.5-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY apps/ws/src ./src
USER bun
EXPOSE 8080
CMD ["bun", "src/index.ts"]
