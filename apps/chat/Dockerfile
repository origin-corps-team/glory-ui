# Glory UI (chat app) as a container: the static app served by its own CLI.
#
#   docker build -f apps/chat/Dockerfile -t glory-ui .
#   docker run --rm -p 3000:3000 glory-ui --server http://host.docker.internal:9931
#
# The page runs in the browser and talks to the glory-server named with
# --server directly, so no traffic passes through this container: it serves
# files and forwards nothing (see cli/server.js).
#
# Build from the repository root (the -f path above): the app compiles the
# lib/ packages' sources during its own build, so the context has to hold
# them.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION} AS build

# The app and every lib/ folder its build compiles.
COPY apps/chat/package.json apps/chat/package-lock.json apps/chat/.npmrc /repo/apps/chat/
COPY lib /repo/lib

WORKDIR /repo/apps/chat
RUN npm ci --ignore-scripts --no-audit --no-fund

# The sources go in after the install, so dependency layers survive edits.
COPY apps/chat /repo/apps/chat
RUN npm run build

FROM node:${NODE_VERSION}-slim AS runtime
WORKDIR /app

# The CLI imports nothing outside Node built-ins, so the runtime image
# carries the app's own files and no node_modules at all.
COPY --from=build /repo/apps/chat/package.json ./
COPY --from=build /repo/apps/chat/bin ./bin
COPY --from=build /repo/apps/chat/cli ./cli
COPY --from=build /repo/apps/chat/dist ./dist

ENV NODE_ENV=production
EXPOSE 3000

# The CLI binds 127.0.0.1 by default; inside a container it must listen on all
# interfaces for the published port to reach it, and never tries to open a
# browser.
ENTRYPOINT ["node", "bin/cli.js", "--host", "0.0.0.0", "--port", "3000", "--no-open"]
