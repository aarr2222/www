FROM node:20-alpine

RUN apk add --no-cache nginx

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY server.js ./
COPY conf/nginx.conf /etc/nginx/nginx.conf.template
COPY start.sh ./
COPY index.html ./
COPY assets ./assets

RUN chmod +x /app/start.sh

CMD ["/app/start.sh"]
