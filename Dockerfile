# Glory UI as one container: the chat app and the code app, both served by
# their own CLIs from a single image.
#
#   docker build -t glory-ui .
#   docker run --rm -p 3000:3000 -p 3001:3001 glory-ui --server http://host.docker.internal:9931
#
# The chat app answers on port 3000, the code app on port 3001. Flags after
# the image name go to both CLIs (--server names the glory-server both apps
# talk to).
#
# The apps run in the browser and talk to the glory-server named with
# --server directly, so no traffic passes through this container: it serves
# files and forwards nothing (see apps/*/cli/server.js).
#
# The context is the repository root, because each app compiles the lib/
# packages' sources during its own build; .dockerignore keeps local
# node_modules and build output out of the context.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION} AS build

COPY lib /repo/lib
COPY apps/chat/package.json apps/chat/package-lock.json apps/chat/.npmrc /repo/apps/chat/
COPY apps/code/package.json apps/code/package-lock.json apps/code/.npmrc /repo/apps/code/

# Dependencies before sources, so a layer survives edits to the apps.
RUN cd /repo/apps/chat && npm ci --ignore-scripts --no-audit --no-fund \
 && cd /repo/apps/code && npm ci --ignore-scripts --no-audit --no-fund

COPY apps/chat /repo/apps/chat
COPY apps/code /repo/apps/code
RUN cd /repo/apps/chat && npm run build \
 && cd /repo/apps/code && npm run build

FROM node:${NODE_VERSION}-slim AS runtime
WORKDIR /app

# The CLIs import nothing outside Node built-ins, so the image carries the
# apps' own files and no node_modules at all.
COPY --from=build /repo/apps/chat/package.json /app/chat/package.json
COPY --from=build /repo/apps/chat/bin /app/chat/bin
COPY --from=build /repo/apps/chat/cli /app/chat/cli
COPY --from=build /repo/apps/chat/dist /app/chat/dist

COPY --from=build /repo/apps/code/package.json /app/code/package.json
COPY --from=build /repo/apps/code/bin /app/code/bin
COPY --from=build /repo/apps/code/cli /app/code/cli
COPY --from=build /repo/apps/code/dist /app/code/dist

COPY docker/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

ENV NODE_ENV=production
# chat on 3000, code on 3001
EXPOSE 3000 3001

# The CLIs bind 127.0.0.1 by default; inside a container they must listen on
# all interfaces for the published ports to reach them, and never try to open
# a browser.
ENTRYPOINT ["/app/entrypoint.sh"]
