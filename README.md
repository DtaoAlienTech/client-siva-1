# Shiva Ganesh Karpuram — Website

Pure · Divine · Natural

| Layer    | Tech                      |
|----------|---------------------------|
| Frontend | Next.js 15 + TypeScript   |
| Backend  | FastAPI (Python 3.12)     |
| Database | MongoDB 7 (password auth) |
| Cache    | Redis 7 (password auth)   |
| Proxy    | Nginx                     |

## Run

```bash
docker compose up -d --build
```

- Website: http://localhost
- API health: http://localhost/api/health
- API docs (dev only): http://localhost/api/docs

```bash
docker compose ps              # status
docker compose logs -f backend # logs
docker compose down            # stop (data kept)
docker compose down -v         # stop + DELETE all data
```

Local credentials live in `.env` (MongoDB / Redis password `Test@123`).

- Admin panel: http://localhost/admin (`admin@gmail.com` / `Test@123` locally)
- MongoDB (local tools): `mongodb://admin:Test%40123@127.0.0.1:27022/?authSource=admin`
- Online ordering is **off** by default (browse-only); switch it on in Admin → Settings.

**Deploying to a server:** see [DEPLOY.md](DEPLOY.md). The site can live at a domain root or under a sub-path such as `dtaoofficial.com/shiva` (`BASE_PATH=/shiva` in `.env`, then rebuild).
For production copy `.env.example` → `.env` and set real secrets.

## Structure

```
docker-compose.yml
nginx/              reverse proxy (only public port: 80)
backend/            FastAPI app
frontend/           Next.js app
design-reference/   original HTML prototype — source of truth for the design
```
