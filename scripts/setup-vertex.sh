#!/usr/bin/env bash
set -euo pipefail

# Setup script for Vertex AI service account and key
# Usage: bash scripts/setup-vertex.sh
# IMPORTANT: Run this locally on your machine where gcloud is installed and you are authenticated.

PROJECT_ID="shining-medium-481422-u4"
SA_NAME="vertex-sa"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
KEY_PATH="$HOME/vertex-sa-key.json"

echo "Project: $PROJECT_ID"

if ! command -v gcloud >/dev/null 2>&1; then
  echo "gcloud command not found. Install Google Cloud SDK first: https://cloud.google.com/sdk/docs/install"
  exit 1
fi

echo "Setting gcloud project to $PROJECT_ID..."
gcloud config set project "$PROJECT_ID"

echo "Enabling Vertex AI API (aiplatform.googleapis.com)..."
gcloud services enable aiplatform.googleapis.com

# Create service account if it doesn't exist
if gcloud iam service-accounts describe "$SA_EMAIL" --project "$PROJECT_ID" >/dev/null 2>&1; then
  echo "Service account $SA_EMAIL already exists. Skipping creation."
else
  echo "Creating service account $SA_NAME..."
  gcloud iam service-accounts create "$SA_NAME" \
    --display-name="vertex-service-account" --project "$PROJECT_ID"
fi

# Grant roles
echo "Binding roles to $SA_EMAIL..."
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${SA_EMAIL}" --role="roles/aiplatform.user" || true

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${SA_EMAIL}" --role="roles/storage.objectViewer" || true

# Create key
if [ -f "$KEY_PATH" ]; then
  echo "Key file $KEY_PATH already exists. Will not overwrite."
  echo "If you want a fresh key, remove $KEY_PATH and re-run this script."
else
  echo "Creating service account key at $KEY_PATH..."
  gcloud iam service-accounts keys create "$KEY_PATH" --iam-account="$SA_EMAIL" --project "$PROJECT_ID"
  echo "Key created. Keep this file safe and DO NOT commit it to git."
fi

echo "Add the following to your shell (or your .env) before starting the server:"
echo "export GOOGLE_APPLICATION_CREDENTIALS=\"$KEY_PATH\""
echo "export GOOGLE_PROJECT_ID=\"$PROJECT_ID\""

echo "To restart the server (example):"
echo "pkill -f server.js || true"
echo "npm start &> /tmp/project-school-server.log &"

echo "Done. Now run the server and test /api/ask-vertex as documented."