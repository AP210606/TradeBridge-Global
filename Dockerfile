FROM node:22-alpine

WORKDIR /app

COPY package.json bun.lock* package-lock.json* ./
RUN npm install --production=false

COPY . .
RUN npm run build

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000

CMD ["npm", "run", "start"]
