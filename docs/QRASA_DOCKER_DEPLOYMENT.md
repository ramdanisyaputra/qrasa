
# QRasa Docker Deployment

This deployment assumes Simetri keeps ownership of public ports `80` and `443`.
QRasa runs on private Docker networks, and `simetri-nginx` routes
`qrasa.ramdanisyaputra.my.id` to `qrasa-nginx`.

## One-Time Server Setup

```bash
docker network create edge-network || true
```

Make sure Cloudflare has:

```text
qrasa.ramdanisyaputra.my.id  A  185.193.67.67  Proxied
```

The QRasa SSL certificate mounted in `simetri-nginx` at
`/etc/ssl/cert-qrasa.pem` and `/etc/ssl/key-qrasa.pem` must cover
`qrasa.ramdanisyaputra.my.id`.

## Configure QRasa

```bash
cd /var/www/qrasa
cp .env.production.example .env
nano .env
```

Generate secrets before building:

```bash
printf 'APP_KEY=base64:%s\n' "$(openssl rand -base64 32)"
printf 'REVERB_APP_KEY=%s\n' "$(openssl rand -hex 16)"
printf 'REVERB_APP_SECRET=%s\n' "$(openssl rand -hex 32)"
```

Put those values into `.env`. Keep `VITE_REVERB_APP_KEY` equal to
`REVERB_APP_KEY`, because the frontend bundle needs the public Reverb key at
build time.

For production behind this reverse proxy, these values should stay:

```ini
APP_ENV=production
APP_DEBUG=false
APP_URL=https://qrasa.ramdanisyaputra.my.id
ASSET_URL=https://qrasa.ramdanisyaputra.my.id
DB_CONNECTION=mysql
DB_HOST=db
REDIS_HOST=redis
BROADCAST_CONNECTION=reverb
QUEUE_CONNECTION=database
DB_QUEUE_RETRY_AFTER=300
OWNER_ASSISTANT_PROVIDER=openai
OWNER_ASSISTANT_MODEL=gpt-5.4
OWNER_ASSISTANT_RATE_LIMIT_COOLDOWN_SECONDS=300
REVERB_HOST=reverb
REVERB_PORT=8080
REVERB_SCHEME=http
VITE_REVERB_HOST=qrasa.ramdanisyaputra.my.id
VITE_REVERB_PORT=443
VITE_REVERB_SCHEME=wss
```

## Start QRasa

```bash
cd /var/www/qrasa
docker compose up -d --build
docker compose exec app php artisan migrate --force
docker compose exec app php artisan optimize
```

When deploying application, queue job, or frontend changes later, rebuild the
PHP app image, the queue worker, and the Nginx web image so Laravel code,
queued jobs, Vite manifest, and Nginx's `public/build` files stay in sync:

```bash
docker compose up -d --build app queue nginx
docker compose exec app php artisan optimize:clear
docker compose exec app php artisan optimize
docker compose exec app php artisan queue:restart
docker compose restart queue
```

If a deployment added or renamed queued job classes, old queue workers may log
`Job is incomplete class` until the `queue` container is rebuilt and restarted.
After the new queue image is running, retry failed jobs so pending chat actions
can finish:

```bash
docker compose exec app php artisan queue:failed
docker compose exec app php artisan queue:retry all
```

If owner assistant logs show OpenAI `429 Rate limit reached`, the queued chat
job now retries safe pre-tool rate limits with backoff. When the rate limit
happens after a tool action already ran, QRasa completes the chat with a visible
rate-limit message instead of replaying the whole action and risking duplicate
stock or recipe mutations. During the local cooldown window, repeated prompts
are answered from chat memory instead of dispatching another AI job. Tune
`OWNER_ASSISTANT_RATE_LIMIT_COOLDOWN_SECONDS` if your provider quota recovers
faster or slower, and use an `OWNER_ASSISTANT_MODEL` with enough quota for
production traffic.

`APP_URL` and `ASSET_URL` are also passed as Docker build arguments because
Wayfinder route helpers are generated during the image build. Keep them set in
`.env` before rebuilding, otherwise generated frontend route helpers can point
at the wrong origin.

## Update Simetri Edge Nginx

After the Simetri config changes are deployed:

```bash
cd /var/www/simetri
docker compose up -d nginx
docker compose exec nginx nginx -t
docker compose restart nginx
```

## Health Checks

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
curl -I https://qrasa.ramdanisyaputra.my.id
docker logs -f qrasa-app
docker logs -f qrasa-nginx
docker logs -f simetri-nginx
```

`qrasa-nginx`, `qrasa-app`, `qrasa-db`, `qrasa-redis`, `qrasa-reverb`,
`qrasa-queue`, and `qrasa-scheduler` should not publish host port `80` or `443`.
