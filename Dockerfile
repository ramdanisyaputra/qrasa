FROM php:8.4-fpm-bookworm AS app

ARG user=www-data
ARG uid=1000
ARG APP_URL=https://qrasa.ramdanisyaputra.my.id
ARG ASSET_URL=https://qrasa.ramdanisyaputra.my.id
ARG VITE_APP_NAME=QRasa
ARG VITE_REVERB_APP_KEY=
ARG VITE_REVERB_HOST=qrasa.ramdanisyaputra.my.id
ARG VITE_REVERB_PORT=443
ARG VITE_REVERB_SCHEME=wss

ENV APP_URL="${APP_URL}" \
    ASSET_URL="${ASSET_URL}" \
    VITE_APP_NAME="${VITE_APP_NAME}" \
    VITE_REVERB_APP_KEY="${VITE_REVERB_APP_KEY}" \
    VITE_REVERB_HOST="${VITE_REVERB_HOST}" \
    VITE_REVERB_PORT="${VITE_REVERB_PORT}" \
    VITE_REVERB_SCHEME="${VITE_REVERB_SCHEME}"

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    libfreetype6-dev \
    libicu-dev \
    libjpeg62-turbo-dev \
    libonig-dev \
    libpng-dev \
    libsqlite3-dev \
    libxml2-dev \
    libzip-dev \
    sqlite3 \
    unzip \
    zip \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install bcmath exif gd intl mbstring pcntl pdo_mysql pdo_sqlite zip \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:latest /usr/bin/composer /usr/bin/composer
COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-bookworm-slim /usr/local/lib/node_modules /usr/local/lib/node_modules

RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

WORKDIR /var/www/html/qrasa

COPY . /var/www/html/qrasa

RUN rm -f bootstrap/cache/*.php \
    && mkdir -p storage/app/public \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/testing \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
    && composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist \
    && npm ci \
    && php artisan wayfinder:generate --with-form \
    && VITE_SKIP_WAYFINDER=1 npm run build \
    && npm cache clean --force \
    && php artisan storage:link --force \
    && chown -R "${user}:${user}" storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

COPY docker/php-fpm/www.conf /usr/local/etc/php-fpm.d/www.conf
COPY docker/php-fpm/entrypoint.sh /usr/local/bin/qrasa-entrypoint
RUN chmod +x /usr/local/bin/qrasa-entrypoint

EXPOSE 9000

ENTRYPOINT ["qrasa-entrypoint"]
CMD ["php-fpm"]

FROM nginx:alpine AS web

WORKDIR /var/www/html/qrasa

COPY --from=app /var/www/html/qrasa/public /var/www/html/qrasa/public
