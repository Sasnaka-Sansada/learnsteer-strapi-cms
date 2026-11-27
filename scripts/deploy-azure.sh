#!/usr/bin/env bash
set -euo pipefail

RESOURCE_GROUP="${AZURE_RESOURCE_GROUP:-Learnsteer_New}"
REVISION_SUFFIX="${1:-vdeploy$(date +%m%d%H%M)}"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==> Building and pushing learnsteer-strapi-cms:latest (linux/amd64)..."
docker buildx build --platform linux/amd64 -t ghcr.io/sasnaka-sansada/learnsteer-strapi-cms:latest "$ROOT_DIR" --push

echo "==> Building and pushing learnsteer-dashboard:latest (linux/amd64)..."
docker buildx build --platform linux/amd64 -t ghcr.io/sasnaka-sansada/learnsteer-dashboard:latest "$ROOT_DIR/dashboard" --push

echo "==> Deploying revision suffix ${REVISION_SUFFIX} to Azure Container Apps (${RESOURCE_GROUP})..."
az containerapp update \
  -n app-strapi-cms \
  -g "$RESOURCE_GROUP" \
  --image ghcr.io/sasnaka-sansada/learnsteer-strapi-cms:latest \
  --revision-suffix "$REVISION_SUFFIX"

az containerapp update \
  -n app-strapi-cms-staging \
  -g "$RESOURCE_GROUP" \
  --image ghcr.io/sasnaka-sansada/learnsteer-strapi-cms:latest \
  --revision-suffix "$REVISION_SUFFIX"

az containerapp update \
  -n app-learnsteer-dashboard \
  -g "$RESOURCE_GROUP" \
  --image ghcr.io/sasnaka-sansada/learnsteer-dashboard:latest \
  --revision-suffix "$REVISION_SUFFIX"

echo "==> Done. New Azure revisions automatically enable the maintenance banner until a Super Administrator turns it off."
