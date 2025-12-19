# Railway Volume Configuration

To persist video processing files across deploys, you need to configure Railway volumes.

## Step 1: Create Volume in Railway Dashboard

1. Go to your Railway project dashboard
2. Click on your service
3. Go to **Settings** → **Volumes**
4. Click **Add Volume**
5. Configure:
   - **Mount Path**: `/app/public/outputs`
   - **Size**: Start with 10GB (can expand later)
6. Click **Create Volume**

## Step 2: Create Second Volume for Uploads

Repeat the process for uploads:
   - **Mount Path**: `/app/public/uploads`
   - **Size**: 20GB

## Step 3: Deploy

Railway will automatically restart your service with the volumes mounted.

## What Gets Stored

| Volume | Path | Contents |
|--------|------|----------|
| uploads | `/app/public/uploads` | Original videos, audio, transcripts, plans |
| outputs | `/app/public/outputs` | Generated clips |

## Notes

- Files in volumes persist across deploys
- Volumes are SSD-backed and fast
- You can expand volume size later without downtime
- Cost: ~$0.25/GB/month

## Alternative: Environment Variable for Storage Path

If you need to use different paths in development vs production, set:

```
STORAGE_PATH=/app/public
```

Then in code use `process.env.STORAGE_PATH || process.cwd() + '/public'`
