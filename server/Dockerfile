FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV TZ=Asia/Shanghai
# 微信云托管默认要求容器监听 80；Docker Compose 部署时会用 PORT=3000 覆盖
ENV PORT=80

COPY package.json package-lock.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY src ./src

EXPOSE 80 3000

CMD ["node", "src/index.js"]
