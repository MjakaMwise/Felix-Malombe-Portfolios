#!/usr/bin/env bash
# Redeploys the site when the site editor (or anyone) pushes a new commit.
# Run it from cron on the server, e.g. every minute:
#   * * * * * /path/to/Felix-Malombe-Portfolios/autodeploy.sh >> /var/log/felix-autodeploy.log 2>&1
set -euo pipefail
cd "$(dirname "$0")"
BRANCH="${BRANCH:-main}"

git fetch --quiet origin "$BRANCH"
if [[ "$(git rev-parse HEAD)" == "$(git rev-parse FETCH_HEAD)" ]]; then
  exit 0
fi
echo "$(date -u +%FT%TZ) deploying $(git rev-parse --short FETCH_HEAD)"
git merge --ff-only --quiet FETCH_HEAD
docker compose up -d --build
