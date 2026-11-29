FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY db ./db
COPY scripts ./scripts
ENV NODE_ENV=production
EXPOSE 5000
# Create the tables (safe to repeat), then start the API.
CMD ["sh", "-c", "node scripts/init-db.js && node src/index.js"]
