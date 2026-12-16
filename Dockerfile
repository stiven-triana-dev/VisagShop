FROM public.ecr.aws/docker/library/node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    NODE_EXTRA_CA_CERTS=/app/certificados/rds-global-bundle.pem
ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/certificados/rds-global-bundle.pem
COPY package.json package-lock.json ./
RUN chmod 755 /app/certificados \
 && chmod 644 /app/certificados/rds-global-bundle.pem \
 && npm ci --omit=dev \
 && npm cache clean --force
COPY --chown=node:node . .
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health > /dev/null || exit 1
CMD ["node", "app.js"]
