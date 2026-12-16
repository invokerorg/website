#!/usr/bin/env bash
# Publish the reviewed main branch. Usage: deploy/deploy.sh <ssh-host>
set -euo pipefail
host="${1:?Usage: deploy/deploy.sh <ssh-host>}"
cd "$(dirname "$0")/.."
[ "$(git branch --show-current)" = main ] || { echo "Switch to main first."; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Commit or discard local changes first."; exit 1; }
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "Local main differs from GitHub."; exit 1; }
python3 deploy/seo.py --check
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
git archive HEAD | tar -x -C "$tmp"
rm -rf "$tmp"/{server,deploy,README.md,.gitignore,.github}
git rev-parse HEAD > "$tmp/REVISION"
chmod -R u=rwX,go=rX "$tmp"
rsync -rlpt --delete "$tmp"/ "$host:/srv/invokertech/site/"
echo "Deployed $(cat "$tmp/REVISION")"
