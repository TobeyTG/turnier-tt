FROM oven/bun AS base

WORKDIR /app

COPY package.json ./

RUN bun install

COPY . .

EXPOSE 8080

CMD ["bun", "run", "start"]