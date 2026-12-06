# Deploying Shiva Ganesh Karpuram to a shared server

The whole shop runs in Docker as the compose project **`shivaganesh`**: mongo, redis, backend, frontend and nginx.
It does not clash with other projects on the same server:

| What | Address on the server | Notes |
|---|---|---|
| Website (our nginx) | `127.0.0.1:8090` | Only reachable from the server itself; the host's reverse proxy forwards the domain here |
| MongoDB | `127.0.0.1:27022` | Only reachable from the server itself (use an SSH tunnel for Compass) |
| Redis, backend, frontend | not published | They talk to each other on the project's private Docker network |

Containers, volumes (`shivaganesh_mongo_data`, `shivaganesh_redis_data`, `shivaganesh_uploads`) and the network are all prefixed `shivaganesh`, so they never mix with other projects.

---

## 1. Check that the ports are free (on the server)

```bash
ss -ltn | grep -E ':(8090|27022)\b' || echo "8090 and 27022 are free"
```
If one is taken, use another free port in `.env` (`HTTP_PORT=` / `MONGO_PORT=`) and in the reverse-proxy config.

## 2. Upload the project

From your computer:
```bash
rsync -av --exclude node_modules --exclude .next --exclude .env --exclude '__pycache__' \
  ~/Videos/shiva-Ganesh/  root@SERVER_IP:/Projects/shiva-Ganesh/
```
(or copy `shivaganesh-deploy.tgz` and run `tar xzf shivaganesh-deploy.tgz` on the server)

## 3. Create the production `.env` (on the server)

```bash
cd /Projects/shiva-Ganesh
bash deploy/make-prod-env.sh dtaoofficial.com/shiva admin@gmail.com   # site at dtaoofficial.com/shiva
#   or: bash deploy/make-prod-env.sh YOUR-DOMAIN.com admin@gmail.com   # site at a domain's root
nano .env          # fill in MAIL_PASSWORD= (support@dtaoofficial.online mailbox password)
```
It sets `SITE_URL=https://dtaoofficial.com/shiva` and `BASE_PATH=/shiva`.
The script also generates strong random passwords for MongoDB, Redis, JWT and the admin, and prints the admin login once. **Save it.**
Want a specific admin password? Change `ADMIN_PASSWORD=` **before the first start**. It is only used to create the admin the first time.

## 4. Start it

```bash
docker compose up -d --build
docker compose ps                   # all services Up / healthy
curl -I http://127.0.0.1:8090/shiva  # HTTP/1.1 200 OK   (just :8090 if BASE_PATH is empty)
docker compose logs backend | grep -i warning   # should print nothing
```

## 5a. Site under dtaoofficial.com/shiva (no new domain needed)

dtaoofficial.com already has DNS and HTTPS on the server, so only one block is added to its nginx:

```bash
grep -rln "server_name.*dtaoofficial.com" /etc/nginx/    # find the file of dtaoofficial.com
nano /etc/nginx/sites-available/THAT-FILE                 # paste deploy/host-nginx-subpath.conf inside the
                                                          #   server { ... } block that has "listen 443 ssl"
nginx -t && systemctl reload nginx
```
Open https://dtaoofficial.com/shiva (admin: https://dtaoofficial.com/shiva/admin).
Nothing else on dtaoofficial.com changes, and the shop's login cookies are limited to `/shiva`.

**Caddy instead of nginx?** Inside the `dtaoofficial.com { ... }` block add:
```
handle /shiva* {
    request_body {
        max_size 10MB
    }
    reverse_proxy 127.0.0.1:8090
}
```

**Moving to its own domain later:** set `SITE_URL=https://NEW-DOMAIN` and `BASE_PATH=` (empty) in `.env`,
run `docker compose up -d --build`, and follow 5b. Data and photos stay as they are.

## 5b. Site on its own domain (host reverse proxy + HTTPS)

DNS: an **A record** for `YOUR-DOMAIN.com` (and `www`) pointing to the server's IP.

**If the server uses nginx** (check with `systemctl status nginx`):
```bash
cp deploy/host-nginx.conf /etc/nginx/sites-available/shivaganesh
sed -i 's/shivaganesh.example/YOUR-DOMAIN.com/g' /etc/nginx/sites-available/shivaganesh
ln -s /etc/nginx/sites-available/shivaganesh /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d YOUR-DOMAIN.com -d www.YOUR-DOMAIN.com
```

**If the server uses Caddy**, add this to the Caddyfile (Caddy gets the HTTPS certificate by itself):
```
YOUR-DOMAIN.com, www.YOUR-DOMAIN.com {
    request_body {
        max_size 10MB
    }
    reverse_proxy 127.0.0.1:8090
}
```

HTTPS is required: login cookies are marked *Secure* in production.

## 6. Daily backups (recommended)

```bash
crontab -e
30 2 * * *  /Projects/shiva-Ganesh/deploy/backup-mongo.sh >> /var/log/shivaganesh-backup.log 2>&1
```
This keeps 14 days of database and photo backups in `/root/backups/shivaganesh`.

Restore a backup:
```bash
set -a; . ./.env; set +a
docker compose exec -T mongo mongorestore --drop --archive --gzip \
  -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin < /root/backups/shivaganesh/db_XXXX.archive.gz
```

## Updating later

```bash
rsync ... (same as step 2)   # .env on the server is kept
docker compose up -d --build
```
Data stays in the Docker volumes. **Never run `docker compose down -v`** on the server: `-v` deletes the database.

## MongoDB Compass from your computer

```bash
ssh -L 27022:127.0.0.1:27022 root@SERVER_IP
# Compass: mongodb://admin:<MONGO_ROOT_PASSWORD>@localhost:27022/?authSource=admin
```
