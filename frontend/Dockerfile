FROM node:20-alpine AS builder

WORKDIR /app

ARG LANGGRAPH_API_BASE=http://5.161.86.16:8000
ENV LANGGRAPH_API_BASE=$LANGGRAPH_API_BASE

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 PORT=${PORT:-3000} node server.js"]
