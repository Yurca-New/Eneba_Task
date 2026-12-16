#!/bin/sh
set -eu
if [ -z "${APP_KEY:-}" ]; then
    : "${APP_SECRET:?Set APP_SECRET or APP_KEY}"
    APP_KEY="$(php -r 'echo "base64:".base64_encode(hash("sha256",getenv("APP_SECRET"),true));')"
    export APP_KEY
fi
export APP_URL="${RENDER_EXTERNAL_URL:-${APP_URL:-http://localhost:8080}}"
sed -i "s/^Listen 80$/Listen ${PORT:-8080}/" /etc/apache2/ports.conf
php artisan migrate --force
php artisan db:seed --force
chown -R www-data:www-data storage bootstrap/cache
exec apache2-foreground
