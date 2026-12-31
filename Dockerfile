FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --chown=node:node server.mjs trial.mjs engine.mjs example.json destinations.json ./
COPY --chown=node:node public/ public/
USER node
ENV HOST_ADDR=0.0.0.0 PORT=4178 DB=/data/pilot.sqlite
VOLUME /data
EXPOSE 4178
HEALTHCHECK --interval=30s --timeout=4s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.mjs"]
