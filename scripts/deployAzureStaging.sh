#!/usr/bin/env bash
set -euo pipefail

mode="${1:---plan}"
case "$mode" in
  --plan|--build|--deploy) ;;
  *) printf 'Usage: %s [--plan|--build|--deploy]\n' "$0" >&2; exit 2 ;;
esac

project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
if [[ "$mode" == --plan ]]; then
  printf '%s\n' 'Plan: package the frontend and API, build tagged images in Azure Container Registry,' \
    'then update the existing staging Container Apps when invoked with --deploy.'
  printf '%s\n' 'Set AZURE_SUBSCRIPTION_ID, AZURE_RESOURCE_GROUP, AZURE_REGISTRY_NAME and AZURE_DEPLOY_TAG to build.' \
    'Set AZURE_API_APP and AZURE_WEB_APP for deployment. Set AZURE_SYNC_JOB to update the optional worker.'
  exit 0
fi

: "${AZURE_SUBSCRIPTION_ID:?Set the staging subscription ID}"
: "${AZURE_RESOURCE_GROUP:?Set the staging resource group}"
: "${AZURE_REGISTRY_NAME:?Set the registry name}"
: "${AZURE_DEPLOY_TAG:?Set a unique release tag}"
if [[ "$mode" == --deploy ]]; then
  : "${AZURE_API_APP:?Set the staging API app name}"
  : "${AZURE_WEB_APP:?Set the staging web app name}"
fi
if [[ ! "$AZURE_DEPLOY_TAG" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$ || "$AZURE_DEPLOY_TAG" == latest ]]; then
  printf '%s\n' 'Use a unique image tag containing letters, numbers, dots, underscores or hyphens.' >&2
  exit 2
fi
command -v az >/dev/null || { printf '%s\n' 'Azure CLI is required.' >&2; exit 1; }

context=$(mktemp -d)
worker_context=$(mktemp -d)
trap 'rm -rf "$context" "$worker_context"' EXIT
mkdir -p "$context/src" "$context/public"
for file in package.json package-lock.json Dockerfile Dockerfile.frontend server.js portalFeatures.js \
  marketplaceFeatures.js profileHistory.js resumeSuggestions.js calendarSync.js companyProfiles.js trust.js operations.js dbConfig.js recruiterScope.js \
  index.html vite.config.js tsconfig.json nginx.container.conf.template; do
  cp "$project_root/frontend/$file" "$context/$file"
done
cp -R "$project_root/frontend/src/." "$context/src/"
cp -R "$project_root/frontend/public/." "$context/public/"
mkdir -p "$worker_context/scripts" "$worker_context/frontend"
cp "$project_root/package.json" "$project_root/package-lock.json" "$project_root/Dockerfile.worker" "$worker_context/"
for file in runBoardSync.mjs syncJobBoards.js atsJobBoards.js validateJobFeed.js importJobFeed.js; do
  cp "$project_root/scripts/$file" "$worker_context/scripts/"
done
for file in dbConfig.js marketplaceFeatures.js profileHistory.js resumeSuggestions.js trust.js recruiterScope.js; do
  cp "$project_root/frontend/$file" "$worker_context/frontend/"
done

registry_server=$(az acr show --subscription "$AZURE_SUBSCRIPTION_ID" --name "$AZURE_REGISTRY_NAME" --query loginServer --output tsv)
for image in talentra-api talentra-web; do
  dockerfile=Dockerfile
  [[ "$image" == talentra-web ]] && dockerfile=Dockerfile.frontend
  az acr build --subscription "$AZURE_SUBSCRIPTION_ID" --registry "$AZURE_REGISTRY_NAME" \
    --file "$dockerfile" --image "$image:$AZURE_DEPLOY_TAG" "$context"
done
az acr build --subscription "$AZURE_SUBSCRIPTION_ID" --registry "$AZURE_REGISTRY_NAME" \
  --file Dockerfile.worker --image "talentra-worker:$AZURE_DEPLOY_TAG" "$worker_context"

if [[ "$mode" == --deploy ]]; then
  az containerapp update --subscription "$AZURE_SUBSCRIPTION_ID" --resource-group "$AZURE_RESOURCE_GROUP" \
    --name "$AZURE_API_APP" --image "$registry_server/talentra-api:$AZURE_DEPLOY_TAG" --output none
  az containerapp update --subscription "$AZURE_SUBSCRIPTION_ID" --resource-group "$AZURE_RESOURCE_GROUP" \
    --name "$AZURE_WEB_APP" --image "$registry_server/talentra-web:$AZURE_DEPLOY_TAG" --output none
  if [[ -n "${AZURE_SYNC_JOB:-}" ]]; then
    az containerapp job update --subscription "$AZURE_SUBSCRIPTION_ID" --resource-group "$AZURE_RESOURCE_GROUP" \
      --name "$AZURE_SYNC_JOB" --image "$registry_server/talentra-worker:$AZURE_DEPLOY_TAG" --output none
  fi
  printf '%s\n' 'Staging image updates requested. Verify both revisions and run the staging smoke checks.'
else
  printf '%s\n' 'Images built. Existing Container Apps were left unchanged.'
fi
