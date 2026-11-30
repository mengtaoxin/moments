#!/usr/bin/env bash
set -euo pipefail

: "${GH_TOKEN:?GH_TOKEN is required}"
: "${CURRENT_SHA:?CURRENT_SHA is required}"
: "${REPO:?REPO is required}"
: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"

mapfile -t ids < <(gh api --jq '.[].id' "/repos/${REPO}/deployments?environment=github-pages&per_page=30")

for id in "${ids[@]}"; do
  [ -z "$id" ] && continue
  success_count=$(gh api --jq '[.[] | select(.state == "success")] | length' "/repos/${REPO}/deployments/${id}/statuses")
  if [ "$success_count" = "0" ]; then
    continue
  fi

  deployed_sha=$(gh api --jq '.sha' "/repos/${REPO}/deployments/${id}")
  if [ "$deployed_sha" = "$CURRENT_SHA" ]; then
    echo "should_deploy=false" >> "$GITHUB_OUTPUT"
    echo "No updates since last successful deployment (${CURRENT_SHA}). Skipping."
  else
    echo "should_deploy=true" >> "$GITHUB_OUTPUT"
    echo "Repository updated since last deployment (${deployed_sha} -> ${CURRENT_SHA})."
  fi
  exit 0
done

echo "should_deploy=true" >> "$GITHUB_OUTPUT"
echo "No successful GitHub Pages deployment found. Deploying."
