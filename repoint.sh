#!/usr/bin/env bash
# Point the Felix portfolio at a domain and verify it end to end.
#
#   ./repoint.sh                     # felixmalombe.com (+ www redirect)
#   ./repoint.sh example.com         # move the site to another domain
#   ./repoint.sh --no-build          # skip the container rebuild
#
# What it does:
#   1. Rebuilds and restarts the nginx container (felixportfolio_app).
#   2. Rewrites the Traefik route for DOMAIN and www.DOMAIN -> DOMAIN.
#   3. Tests the route locally, then checks public DNS and the TLS certificate.
set -euo pipefail

DOMAIN="felixmalombe.com"
BUILD=1
for arg in "$@"; do
  case "$arg" in
    --no-build) BUILD=0 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    -*) echo "Unknown option: $arg" >&2; exit 1 ;;
    *) DOMAIN="${arg#www.}" ;;
  esac
done

DIR="$(cd "$(dirname "$0")" && pwd)"
ROUTE=/root/traefik/dynamic/felixportfolio.yml
CONTAINER=felixportfolio_app
SERVER_IP="$(curl -s -4 --max-time 5 ifconfig.me || hostname -I | awk '{print $1}')"
DOMAIN_RE="${DOMAIN//./\\\\.}"

ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$*"; }

echo "Repointing portfolio -> $DOMAIN (server $SERVER_IP)"

# 1. Container
echo "[1/4] Container"
cd "$DIR"
if [[ $BUILD -eq 1 ]]; then
  docker compose up -d --build >/dev/null 2>&1 && ok "built and started $CONTAINER"
else
  docker compose up -d >/dev/null 2>&1 && ok "started $CONTAINER"
fi

# 2. Traefik route (file provider watches the directory; no restart needed)
echo "[2/4] Traefik route"
cat > "$ROUTE" <<EOF
# Felix Malombe portfolio — static site, $DIR
# Written by repoint.sh on $(date -u +%Y-%m-%dT%H:%M:%SZ)
http:
  routers:
    felixportfolio:
      rule: "Host(\`$DOMAIN\`) || Host(\`www.$DOMAIN\`)"
      entryPoints:
        - websecure
      service: felixportfolio
      middlewares:
        - felixportfolio-www-to-apex
      tls:
        certResolver: le

  middlewares:
    felixportfolio-www-to-apex:
      redirectRegex:
        regex: "^https?://www\\\\.$DOMAIN_RE/(.*)"
        replacement: "https://$DOMAIN/\${1}"
        permanent: true

  services:
    felixportfolio:
      loadBalancer:
        servers:
          - url: "http://$CONTAINER:80"
EOF
ok "wrote $ROUTE"
sleep 3

# 3. Local check (bypasses public DNS)
echo "[3/4] Local routing"
code=$(curl -sk -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/")
[[ $code == 200 ]] && ok "https://$DOMAIN/ -> 200" || fail "https://$DOMAIN/ -> $code"
loc=$(curl -sk -o /dev/null -w '%{redirect_url}' --resolve "www.$DOMAIN:443:127.0.0.1" "https://www.$DOMAIN/")
[[ $loc == "https://$DOMAIN/" ]] && ok "www redirects to apex" || fail "www redirect -> '${loc:-none}'"

# 4. Public DNS + certificate
echo "[4/4] DNS and TLS"
dns_ok=1
for host in "$DOMAIN" "www.$DOMAIN"; do
  ips=$(dig +short "$host" A @1.1.1.1 | grep -E '^[0-9.]+$' | tr '\n' ' ')
  if [[ " $ips " == *" $SERVER_IP "* ]]; then
    ok "$host -> $SERVER_IP"
  else
    fail "$host -> ${ips:-nothing} (want $SERVER_IP)"
    dns_ok=0
  fi
done

if [[ $dns_ok -eq 1 ]]; then
  issuer=$(echo | openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null \
           | openssl x509 -noout -issuer 2>/dev/null || true)
  if [[ $issuer == *"Let's Encrypt"* ]]; then
    ok "certificate: $issuer"
  else
    warn "certificate not issued yet (${issuer:-none}); Traefik retries automatically — rerun in a few minutes"
  fi
else
  echo
  echo "DNS is not pointing here yet. At your DNS provider (nameservers: $(dig +short NS "$DOMAIN" | tr '\n' ' ')) set:"
  echo "    A      @    $SERVER_IP"
  echo "    CNAME  www  $DOMAIN"
  echo "and remove any old records (e.g. Vercel) for these names. Then rerun ./repoint.sh --no-build"
fi
