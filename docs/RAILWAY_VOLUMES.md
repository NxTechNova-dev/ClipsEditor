# Railway Volume Configuration

## Storage Architecture

Editur uses a separate `/storage` directory for user-generated files to keep them separate from static assets in `/public`.

## Setup Instructions

### Step 1: Configure Railway Volume

1. Go to your Railway project dashboard
2. Click on your Editur-AI service
3. Go to **Settings** → **Volumes**
4. Create a volume with:
   - **Mount Path**: `/app/storage`
   - **Size**: 50GB (or as needed)

### Step 2: Environment Variable (Optional)

You can override the storage path with an environment variable:

```
STORAGE_PATH=/app/storage
```

## File Structure

```
/app/storage/               <- Railway Volume mounted here
├── uploads/
│   ├── {userId}/           <- User uploads
│   │   ├── video.mp4
│   │   └── audio/
│   ├── transcripts/        <- Transcription JSONs
│   └── plans/              <- LLM clip plan JSONs
└── outputs/
    └── {videoId}/          <- Generated clips
        ├── clip_0.mp4
        ├── clip_1.mp4
        └── ...
```

## How Files Are Served

Files in `/storage` are served via the API route:

```
GET /api/storage/{path}
```

Examples:
- Video clip: `/api/storage/outputs/abc123/clip_0.mp4`
- Transcript: `/api/storage/uploads/transcripts/transcript-abc123.json`

## Development vs Production

| Environment | Storage Path |
|-------------|-------------|
| Development | `./public` (default Next.js static folder) |
| Production  | `/app/storage` (Railway volume) |

The code automatically detects the environment and uses the appropriate path.

## Benefits

1. **Static assets preserved** - `/public` folder images/logos remain accessible
2. **Persistent storage** - Volume persists across deploys
3. **Secure file serving** - API route handles range requests for video streaming
4. **Clean separation** - User content separate from app assets
