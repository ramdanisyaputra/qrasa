#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."

git fetch origin main
git checkout main
git pull --ff-only origin main

docker compose up -d --build --remove-orphans

docker exec qrasa-app php artisan migrate --force
docker exec qrasa-app php artisan optimize:clear
docker exec qrasa-app php artisan optimize
