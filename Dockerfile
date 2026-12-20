FROM node:24-bookworm AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY scripts ./scripts
COPY web ./web
COPY js ./js
COPY css ./css
COPY assets ./assets
COPY index.html tribunal.html tsconfig.json ./
RUN npm run build

FROM rust:1-bookworm AS api
WORKDIR /app
COPY server ./server
RUN cargo build --locked --release --manifest-path server/Cargo.toml

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libssl3 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=web /app/dist ./dist
COPY --from=api /app/server/target/release/reverie ./reverie
ENV PORT=8787
USER 65532:65532
EXPOSE 8787
ENTRYPOINT ["./reverie"]
