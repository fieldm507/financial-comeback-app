FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat

COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Inlined into the browser bundle at build time. Railway should pass the
# public https address as a build argument. No Stripe keys or database.
ARG NEXT_PUBLIC_APP_URL=https://financial-comeback-app-production.up.railway.app
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

# prisma generate only reads this variable. It does not open a database.
RUN DATABASE_URL="file:./dev.db" npx prisma generate && npx next build

ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
EXPOSE 3000

# Create the volume directory, sync the schema, then listen on Railway's port.
CMD ["sh", "-c", "mkdir -p /data && npx prisma db push --skip-generate && npx next start -H 0.0.0.0 -p ${PORT:-3000}"]
