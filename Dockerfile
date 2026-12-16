FROM node:24-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY resources resources
COPY tsconfig.json vite.config.js playwright.config.ts ./
COPY e2e e2e
RUN npm run build

FROM php:8.4-apache-bookworm AS php-base
RUN apt-get update && apt-get install -y --no-install-recommends libpq-dev unzip \
    && docker-php-ext-install pdo_pgsql \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /var/www/html
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
ENV COMPOSER_ALLOW_SUPERUSER=1
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-scripts --no-autoloader --prefer-dist
COPY . .
RUN mkdir -p storage/framework/views storage/framework/sessions storage/framework/cache/data storage/logs \
    && composer dump-autoload --no-dev --optimize --no-interaction

FROM php-base AS tests
RUN composer install --prefer-dist --no-interaction
CMD ["php", "vendor/bin/phpunit"]

FROM php-base AS demo
COPY --from=frontend /app/public/build public/build
COPY deploy/apache.conf /etc/apache2/sites-available/000-default.conf
RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && chown -R www-data:www-data storage bootstrap/cache
ENV APP_ENV=production APP_DEBUG=false DB_CONNECTION=pgsql LOG_CHANNEL=stderr
CMD ["sh", "deploy/start.sh"]
