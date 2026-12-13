#!/usr/bin/env bash
# Bootstrap VPS Study Buddy (Ubuntu 22.04) — jalankan sebagai user studybuddy
# yang punya sudo:  bash bootstrap-vps.sh
# Script ini idempotent: aman dijalankan ulang.
set -euo pipefail

DOMAIN="friendlystudybuddy.com"
APP_DIR="/opt/studybuddy"
REPO="https://github.com/raihanaiooo/studybuddy-pmw2026.git"

echo "==> Update sistem"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
sudo apt-get install -y ca-certificates curl gnupg git ufw

echo "==> Install Docker (repo resmi)"
if ! command -v docker >/dev/null 2>&1; then
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
    | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io \
    docker-buildx-plugin docker-compose-plugin
fi
sudo usermod -aG docker "$USER" || true

echo "==> Install Caddy (repo resmi)"
if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
fi

echo "==> Firewall: hanya SSH, HTTP, HTTPS"
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

echo "==> Ambil kode branch deployment"
sudo mkdir -p "$APP_DIR"
sudo chown "$USER":"$USER" "$APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch origin deployment
  git -C "$APP_DIR" checkout deployment
  git -C "$APP_DIR" pull --ff-only origin deployment
else
  git clone --branch deployment "$REPO" "$APP_DIR"
fi

echo "==> File .env"
if [ -n "${VITE_SUPABASE_URL:-}" ] && [ -n "${VITE_SUPABASE_ANON_KEY:-}" ]; then
  cat > "$APP_DIR/.env" <<EOF
VITE_SUPABASE_URL=$VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
WEB_PORT=8080
EOF
  chmod 600 "$APP_DIR/.env"
  echo ".env diperbarui dari environment."
elif [ ! -f "$APP_DIR/.env" ]; then
  SUPABASE_URL="${VITE_SUPABASE_URL:-}"
  SUPABASE_ANON_KEY="${VITE_SUPABASE_ANON_KEY:-}"
  if [ -z "$SUPABASE_URL" ] || [ -z "$SUPABASE_ANON_KEY" ]; then
    if [ -t 0 ]; then
      [ -n "$SUPABASE_URL" ] || read -rp "VITE_SUPABASE_URL: " SUPABASE_URL
      [ -n "$SUPABASE_ANON_KEY" ] || read -rp "VITE_SUPABASE_ANON_KEY: " SUPABASE_ANON_KEY
    else
      echo "ERROR: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY kosong." >&2
      echo "Isi GitHub secrets dengan nama persis itu, lalu jalankan ulang workflow." >&2
      exit 1
    fi
  fi
  cat > "$APP_DIR/.env" <<EOF
VITE_SUPABASE_URL=$SUPABASE_URL
VITE_SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY
WEB_PORT=8080
EOF
  chmod 600 "$APP_DIR/.env"
  echo ".env dibuat."
else
  echo ".env sudah ada, tidak ditimpa."
fi

echo "==> Bind container hanya ke localhost (Docker melewati UFW, jadi ini wajib)"
cat > "$APP_DIR/docker-compose.override.yml" <<'EOF'
services:
  web:
    ports: !override
      - "127.0.0.1:${WEB_PORT:-8080}:80"
EOF

echo "==> Jalankan container web"
cd "$APP_DIR"
sudo docker compose up -d --build
sleep 5
curl -fsS http://127.0.0.1:8080/health && echo " <- container sehat"

echo "==> Konfigurasi Caddy (HTTPS otomatis)"
sudo tee /etc/caddy/Caddyfile >/dev/null <<EOF
$DOMAIN, www.$DOMAIN {
    reverse_proxy 127.0.0.1:8080
}
EOF
sudo systemctl restart caddy
sleep 5
echo "==> Status Caddy & sertifikat"
sudo systemctl --no-pager --lines=0 status caddy || true
sudo journalctl -u caddy --no-pager -n 30 || true
curl -skI --max-time 10 "https://$DOMAIN" | head -5 || echo "HTTPS belum menjawab (sertifikat mungkin masih diterbitkan)"

echo
echo "Selesai. Cek https://$DOMAIN (butuh DNS sudah resolve ke IP VPS ini)."
