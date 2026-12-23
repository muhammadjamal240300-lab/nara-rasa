FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY client/package*.json ./client/
RUN npm --prefix client install

COPY . .
RUN npm run build

ENV PORT=3001
EXPOSE 3001
CMD ["node", "server/index.js"]
