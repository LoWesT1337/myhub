# Deploying My Hub to `me.feurstein.app`

My Hub is configured to run cleanly alongside existing applications on your host computer without port, container, or volume collisions (`name: myhub`, default host port `8081`).

---

## 1. Clone & Configure `.env` on the Host Computer

```bash
git clone https://github.com/LoWesT1337/myhub.git
cd myhub
cp .env.example .env
```

Edit `.env` before starting Docker on your internet-facing host:

- Set a strong **`POSTGRES_PASSWORD`** (and matching password in **`DATABASE_URL`**).
- Set **`MYHUB_PASSWORD`** to a strong personal password (locks the app immediately on boot before anyone can hit `me.feurstein.app`).
- Set **`AUTH_SECRET`** to a random 32+ character string (or leave blank to auto-generate and store one in PostgreSQL).
- Keep **`WEB_PORT=8081`** (or choose any free host port if `8081` is already taken).

---

## 2. Start the Docker Stack

```bash
docker compose up --build -d
```

Verify locally on the host computer:

```bash
curl http://localhost:8081/api/health
```

Expected response:

```json
{"status":"ok","database":"connected","timestamp":"..."}
```

---

## 3. Route `me.feurstein.app` via Your Existing Cloudflare Tunnel

### Option A — Cloudflare Zero Trust Dashboard (Remote-Managed Tunnel)
1. Open **Cloudflare Zero Trust** → **Networks** → **Tunnels** → select your existing tunnel → **Configure**.
2. Under **Public Hostname**, click **Add a public hostname**:
   - **Subdomain:** `me`
   - **Domain:** `feurstein.app`
   - **Service Type:** `HTTP`
   - **URL:** `localhost:8081` (or `myhub-web:80` if your `cloudflared` container shares the `myhub_default` Docker network)
3. Save. Cloudflare automatically creates the `me.feurstein.app` DNS CNAME record pointing to your tunnel.

### Option B — Local `cloudflared` `config.yml` (CLI-Managed Tunnel)
Add this ingress rule **above** the final `http_status:404` catch-all rule in your existing `config.yml`:

```yaml
ingress:
  - hostname: me.feurstein.app
    service: http://localhost:8081
  # ...your existing app rules...
  - service: http_status:404
```

Then add the DNS route (if not already present) and restart `cloudflared`:

```bash
cloudflared tunnel route dns <YOUR_TUNNEL_NAME> me.feurstein.app
```

---

## 4. Verify Internet Access

1. Visit **https://me.feurstein.app** in your browser.
2. You should see the **My Hub Sign-In Gate**.
3. Sign in with your `MYHUB_PASSWORD` (session persists for 14 days via `HttpOnly`, `SameSite=Lax`, `Secure` cookie over HTTPS).
