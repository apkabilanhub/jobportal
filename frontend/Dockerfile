FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js portalFeatures.js marketplaceFeatures.js profileHistory.js resumeSuggestions.js calendarSync.js trust.js operations.js dbConfig.js recruiterScope.js ./
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 4000

CMD ["node", "server.js"]
