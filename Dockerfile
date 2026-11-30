FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build
ENV NODE_ENV=production
ENV PORT=43123
ENV HOSTNAME=0.0.0.0
EXPOSE 43123
CMD ["sh", "-c", "npx prisma db push && npx next start -H 0.0.0.0 -p 43123"]
