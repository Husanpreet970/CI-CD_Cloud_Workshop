#!/usr/bin/env bash
# Deploys the backend to Google Cloud Run. Secrets live in Secret Manager;
# nothing sensitive is stored in the repo or the image.
#
# Prerequisites: gcloud CLI logged in (gcloud auth login), a GCP project with
# billing enabled, and a MongoDB Atlas cluster (see README, section 2).
#
# Usage:
#   export PROJECT_ID=my-gcp-project
#   export MONGO_URI='mongodb+srv://user:pass@cluster.mongodb.net/student_management?retryWrites=true&w=majority'
#   export ADMIN_SETUP_KEY='choose-a-setup-key'
#   ./deploy/deploy-cloudrun.sh
set -euo pipefail

: "${PROJECT_ID:?Set PROJECT_ID}"
: "${MONGO_URI:?Set MONGO_URI}"
: "${ADMIN_SETUP_KEY:?Set ADMIN_SETUP_KEY}"
REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-student-management-api}"
CORS_ORIGIN="${CORS_ORIGIN:-}"
JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 32)}"

gcloud config set project "$PROJECT_ID"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com secretmanager.googleapis.com

# create-or-update a secret from a value
put_secret() {
  local name="$1" value="$2"
  if gcloud secrets describe "$name" >/dev/null 2>&1; then
    printf '%s' "$value" | gcloud secrets versions add "$name" --data-file=-
  else
    printf '%s' "$value" | gcloud secrets create "$name" --data-file=- --replication-policy=automatic
  fi
}

# Keep an existing JWT secret on re-deploys so admin sessions stay valid.
if gcloud secrets describe sms-jwt-secret >/dev/null 2>&1 && [ -z "${ROTATE_JWT:-}" ]; then
  echo "Keeping existing sms-jwt-secret (set ROTATE_JWT=1 to rotate)"
else
  put_secret sms-jwt-secret "$JWT_SECRET"
fi
put_secret sms-mongo-uri "$MONGO_URI"
put_secret sms-admin-setup-key "$ADMIN_SETUP_KEY"

# Let the Cloud Run runtime service account read the secrets.
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
RUNTIME_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
for s in sms-jwt-secret sms-mongo-uri sms-admin-setup-key; do
  gcloud secrets add-iam-policy-binding "$s" \
    --member="serviceAccount:${RUNTIME_SA}" \
    --role="roles/secretmanager.secretAccessor" >/dev/null
done

# Build from ./backend and deploy; secrets are injected as env vars.
gcloud run deploy "$SERVICE" \
  --source ./backend \
  --region "$REGION" \
  --allow-unauthenticated \
  --set-secrets "MONGO_URI=sms-mongo-uri:latest,JWT_SECRET=sms-jwt-secret:latest,ADMIN_SETUP_KEY=sms-admin-setup-key:latest" \
  --set-env-vars "NODE_ENV=production${CORS_ORIGIN:+,CORS_ORIGIN=$CORS_ORIGIN}" \
  --min-instances 0 --max-instances 3

URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
echo
echo "Deployed: $URL"
echo "Health:   $URL/api/health"
