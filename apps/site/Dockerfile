# Only packs the built pages: bun run --cwd apps/site build && docker build apps/site
FROM docker.io/library/caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY dist /srv
USER nobody
EXPOSE 3006
