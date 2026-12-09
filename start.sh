#!/bin/sh
set -e

PORT=${PORT:-8080}
sed "s/__PORT__/${PORT}/g" /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf

node /app/server.js &

exec nginx -g "daemon off;"
