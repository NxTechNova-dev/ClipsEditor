#!/bin/bash
set -e

# Configuration
PROJECT_ID="editur-480116"
REGION="us-central1"
BUCKET_NAME="editur-media-primary-${PROJECT_ID}" # Unique name
REPO_NAME="editur-repo"

echo "🚀 Starting Editur AI SOTA Setup on Project: $PROJECT_ID"

# 1. Set Project
echo "🔧 Configuring Project..."
gcloud config set project $PROJECT_ID

# 2. Enable APIs (Heavy Services - might take a minute)
echo "🔌 Enabling AI Services..."
gcloud services enable \
    run.googleapis.com \
    artifactregistry.googleapis.com \
    videointelligence.googleapis.com \
    aiplatform.googleapis.com \
    cloudbuild.googleapis.com \
    compute.googleapis.com \
    storage.googleapis.com

# 3. Create Storage Bucket
echo "🪣 Creating Media Bucket..."
if ! gsutil ls -b gs://$BUCKET_NAME > /dev/null 2>&1; then
    gsutil mb -l $REGION gs://$BUCKET_NAME
else
    echo "   Bucket exists."
fi

# 4. Create Artifact Registry
echo "📦 Creating Artifact Registry..."
if ! gcloud artifacts repositories describe $REPO_NAME --location=$REGION > /dev/null 2>&1; then
    gcloud artifacts repositories create $REPO_NAME \
        --repository-format=docker \
        --location=$REGION \
        --description="Editur AI Docker Images"
else
    echo "   Repository exists."
fi

echo "✅ GCP Setup Complete!"
echo "----------------------------------------"
echo "Project: $PROJECT_ID"
echo "Bucket:  gs://$BUCKET_NAME"
echo "Repo:    $REGION-docker.pkg.dev/$PROJECT_ID/$REPO_NAME"
echo "----------------------------------------"
