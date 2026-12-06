#!/usr/bin/env bash
# Creates a production .env with strong random passwords.
# Usage (on the server, inside the project folder):
#   bash deploy/make-prod-env.sh shivaganesh.in admin@gmail.com             (site at the domain root)
#   bash deploy/make-prod-env.sh dtaoofficial.com/shiva admin@gmail.com     (site under a sub-path)
set -euo pipefail
ADDR="${1:?usage: make-prod-env.sh <domain[/path]> <admin-email>}"
ADMIN_EMAIL="${2:?usage: make-prod-env.sh <domain[/path]> <admin-email>}"
ADDR="${ADDR#https://}"; ADDR="${ADDR#http://}"; ADDR="${ADDR%/}"
DOMAIN="${ADDR%%/*}"
BASE_PATH=""; [ "$ADDR" != "$DOMAIN" ] && BASE_PATH="/${ADDR#*/}"
if [ -n "$BASE_PATH" ] && ! [[ "$BASE_PATH" =~ ^(/[a-z0-9-]+)+$ ]]; then
  echo "The path must be lowercase letters, digits or '-', e.g. dtaoofficial.com/shiva"; exit 1
fi
[ -f .env ] && { echo ".env already exists — not overwriting. Delete it first if you really want a new one."; exit 1; }
rand() { openssl rand -hex "$1"; }          # hex = no characters that need URL-encoding
MONGO_PW=$(rand 24); REDIS_PW=$(rand 24); ADMIN_PW=$(rand 9); JWT=$(rand 48)
cat > .env <<ENV
COMPOSE_PROJECT_NAME=shivaganesh

# Site is only reachable from this server; the host reverse proxy adds HTTPS for the domain
HTTP_BIND=127.0.0.1
HTTP_PORT=8090
MONGO_PORT=27022
SITE_URL=https://${DOMAIN}${BASE_PATH}
# Sub-path the site lives under (e.g. /shiva), empty = domain root. Rebuild after changing.
BASE_PATH=${BASE_PATH}

MONGO_ROOT_USER=admin
MONGO_ROOT_PASSWORD=${MONGO_PW}
MONGO_DB=shivaganesh
MONGO_URL=mongodb://admin:${MONGO_PW}@mongo:27017/shivaganesh?authSource=admin

REDIS_PASSWORD=${REDIS_PW}
REDIS_URL=redis://:${REDIS_PW}@redis:6379/0

ADMIN_EMAIL=${ADMIN_EMAIL}
ADMIN_PASSWORD=${ADMIN_PW}

JWT_SECRET=${JWT}
ENVIRONMENT=production

SMS_PROVIDER=console
MSG91_AUTH_KEY=
MSG91_TEMPLATE_ID=
GOOGLE_CLIENT_ID=
GOOGLE_MAPS_API_KEY=

MAIL_HOST=smtp.hostinger.com
MAIL_PORT=465
MAIL_USERNAME=support@dtaoofficial.online
MAIL_PASSWORD=
MAIL_SENDER_NAME=Shiva Ganesh Karpuram
ENV
chmod 600 .env
echo "Created .env  (chmod 600)   site: https://${DOMAIN}${BASE_PATH}"
echo "Admin login:  ${ADMIN_EMAIL}  /  ${ADMIN_PW}     <- save this now"
echo "Next: put the email password in MAIL_PASSWORD=, then: docker compose up -d --build"
