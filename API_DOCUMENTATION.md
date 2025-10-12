# EditurAI B2B API Documentation

Welcome to the EditurAI B2B API! This documentation will help you integrate our powerful video processing capabilities into your applications.

## Base URL

```
https://your-editur-app.railway.app/api/v1
```

## Authentication

All API requests require authentication using API keys. Include your API key in the Authorization header:

```
Authorization: Bearer editur_live_your_api_key_here
```

### Getting API Keys

1. Register your business account
2. Purchase a credit package
3. Generate API keys in your dashboard
4. Use the API keys to authenticate requests

## Credit System

Our API uses a credit-based pricing model:

- **Video Upload/Analysis**: 10 credits per minute
- **Clip Generation**: 3 credits per minute
- **API Status Check**: 0.1 credits per request
- **Webhook Delivery**: 1 credit per delivery

## Rate Limits

- 1,000 requests per hour per API key
- Burst allowance: 100 requests per minute
- Rate limit headers included in responses

## Endpoints

### Authentication

#### Register API Client
```http
POST /api/v1/auth/register
Content-Type: application/json

{
  \"companyName\": \"Your Company\",
  \"contactEmail\": \"contact@yourcompany.com\",
  \"contactName\": \"John Doe\",
  \"password\": \"secure_password\",
  \"packageId\": \"optional_package_id\"
}
```

#### Generate API Key
```http
POST /api/v1/auth/api-keys
Authorization: Bearer editur_live_your_api_key_here
Content-Type: application/json

{
  \"name\": \"Production API Key\",
  \"permissions\": [\"videos.process\", \"credits.read\"],
  \"expiresAt\": \"2024-12-31T23:59:59Z\"
}
```

#### List API Keys
```http
GET /api/v1/auth/api-keys
Authorization: Bearer editur_live_your_api_key_here
```

### Credit Management

#### Check Credit Balance
```http
GET /api/v1/credits/balance
Authorization: Bearer editur_live_your_api_key_here
```

**Response:**
```json
{
  \"success\": true,
  \"data\": {
    \"creditBalance\": 1500,
    \"monthlyQuota\": 5000,
    \"quotaUsed\": 1200,
    \"quotaRemaining\": 3800,
    \"creditsUsedThisMonth\": 450,
    \"quotaResetDate\": \"2024-02-01T00:00:00Z\",
    \"daysUntilReset\": 15,
    \"package\": {
      \"id\": \"pkg_123\",
      \"name\": \"Professional\",
      \"creditsIncluded\": 5000,
      \"monthlyPrice\": 99.00
    },
    \"status\": \"ACTIVE\"
  }
}
```

#### Get Usage Statistics
```http
GET /api/v1/credits/usage?days=30&page=1&limit=50
Authorization: Bearer editur_live_your_api_key_here
```

**Query Parameters:**
- `days`: Number of days to look back (default: 30)
- `page`: Page number (default: 1)
- `limit`: Items per page (max: 100, default: 50)
- `endpoint`: Filter by specific endpoint
- `start_date`: Start date (YYYY-MM-DD)
- `end_date`: End date (YYYY-MM-DD)

#### List Credit Packages
```http
GET /api/v1/credits/packages
```

### Video Processing

#### Process Video
```http
POST /api/v1/videos/process
Authorization: Bearer editur_live_your_api_key_here
Content-Type: multipart/form-data

file=@video.mp4
num_clips=3
aspect_ratio=9:16
webhook_url=https://your-app.com/webhook
```

**Parameters:**
- `file`: Video file (max 500MB)
- `num_clips`: Number of clips to generate (default: 3)
- `aspect_ratio`: Output aspect ratio (9:16, 16:9, 1:1)
- `webhook_url`: Optional webhook URL for notifications

**Response:**
```json
{
  \"success\": true,
  \"message\": \"Video processing started\",
  \"data\": {
    \"processingId\": \"video_123\",
    \"externalJobId\": \"job_456\",
    \"status\": \"PROCESSING\",
    \"estimatedDuration\": 120,
    \"creditsConsumed\": 45,
    \"remainingCredits\": 1455,
    \"webhook\": {
      \"url\": \"https://your-app.com/webhook\",
      \"events\": [\"processing.completed\", \"processing.failed\"]
    },
    \"statusEndpoint\": \"/api/v1/videos/video_123/status\",
    \"estimatedCompletionTime\": \"2024-01-15T10:30:00Z\"
  }
}
```

#### Check Processing Status
```http
GET /api/v1/videos/{video_id}/status
Authorization: Bearer editur_live_your_api_key_here
```

#### Get Generated Clips
```http
GET /api/v1/videos/{video_id}/clips
Authorization: Bearer editur_live_your_api_key_here
```

## Webhooks

Webhooks allow you to receive real-time notifications about processing status changes.

### Webhook Events

- `processing.started`: Video processing has begun
- `processing.completed`: Video processing completed successfully
- `processing.failed`: Video processing failed
- `credits.low`: Credit balance is below 10%
- `quota.exceeded`: Monthly quota exceeded

### Webhook Payload

```json
{
  \"event\": \"processing.completed\",
  \"timestamp\": \"2024-01-15T10:30:00Z\",
  \"data\": {
    \"processingId\": \"video_123\",
    \"status\": \"completed\",
    \"clips\": [
      {
        \"id\": \"clip_1\",
        \"url\": \"https://storage.editur.ai/clips/clip_1.mp4\",
        \"duration\": 30,
        \"startTime\": 0,
        \"endTime\": 30
      }
    ]
  }
}
```

### Webhook Security

Webhooks are signed using HMAC-SHA256. Verify the signature using the `X-Editur-Signature` header.

## Error Handling

### HTTP Status Codes

- `200`: Success
- `201`: Created
- `202`: Accepted (processing started)
- `400`: Bad Request
- `401`: Unauthorized
- `402`: Payment Required (insufficient credits)
- `403`: Forbidden
- `404`: Not Found
- `429`: Too Many Requests
- `500`: Internal Server Error

### Error Response Format

```json
{
  \"error\": \"Error message\",
  \"details\": {
    \"code\": \"INSUFFICIENT_CREDITS\",
    \"required\": 50,
    \"available\": 25
  }
}
```

## SDKs and Libraries

### Node.js/JavaScript

```javascript
const EditurAI = require('@editurai/sdk');

const client = new EditurAI({
  apiKey: 'editur_live_your_api_key_here'
});

// Process video
const result = await client.videos.process({
  file: fs.createReadStream('video.mp4'),
  numClips: 3,
  aspectRatio: '9:16'
});

console.log('Processing ID:', result.processingId);
```

### Python

```python
import editurai

client = editurai.Client(api_key='editur_live_your_api_key_here')

# Process video
with open('video.mp4', 'rb') as f:
    result = client.videos.process(
        file=f,
        num_clips=3,
        aspect_ratio='9:16'
    )

print(f\"Processing ID: {result.processing_id}\")
```

### cURL Examples

```bash
# Check credit balance
curl -H \"Authorization: Bearer editur_live_your_api_key_here\" \\n     https://your-app.railway.app/api/v1/credits/balance

# Process video
curl -X POST \n     -H \"Authorization: Bearer editur_live_your_api_key_here\" \n     -F \"file=@video.mp4\" \n     -F \"num_clips=3\" \n     -F \"aspect_ratio=9:16\" \n     https://your-app.railway.app/api/v1/videos/process
```

## Best Practices

1. **API Key Security**: Never expose API keys in client-side code
2. **Error Handling**: Always handle API errors gracefully
3. **Rate Limiting**: Implement exponential backoff for rate-limited requests
4. **Webhooks**: Use webhooks for long-running operations instead of polling
5. **Credit Monitoring**: Monitor credit usage to avoid service interruptions
6. **File Size**: Optimize video files before upload to reduce credit usage

## Support

- **Email**: api-support@editur.ai
- **Documentation**: https://docs.editur.ai
- **Status Page**: https://status.editur.ai
- **Community**: https://community.editur.ai

## Changelog

### v1.0.0 (2024-01-15)
- Initial API release
- Video processing endpoints
- Credit management system
- Webhook notifications
- API key authentication