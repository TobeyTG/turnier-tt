FROM docker.io/library/ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
      build-essential ca-certificates curl unzip xz-utils pkg-config file \
      libwebkit2gtk-4.1-dev libssl-dev librsvg2-dev libayatana-appindicator3-dev \
      webkit2gtk-driver xvfb xauth dbus-x11 fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

ENV RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo PATH=/opt/cargo/bin:/opt/bun/bin:/opt/node/bin:$PATH
RUN curl -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain stable \
    && cargo install tauri-driver --locked
RUN curl -fsSL https://bun.sh/install | BUN_INSTALL=/opt/bun bash
RUN mkdir /opt/node && curl -fsSL https://nodejs.org/dist/v24.8.0/node-v24.8.0-linux-x64.tar.xz \
    | tar -xJ -C /opt/node --strip-components=1

WORKDIR /app
