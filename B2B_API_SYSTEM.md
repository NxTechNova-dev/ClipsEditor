# B2B API Credit System - Comprehensive Implementation Plan

## Overview
This document outlines the complete implementation of a B2B API credit system for EditurAI, enabling businesses and developers to integrate our video processing capabilities into their applications through a robust, scalable API.

## System Architecture

### 1. Credit Package System
- **Starter Package**: 1,000 credits - $29/month
- **Professional Package**: 5,000 credits - $99/month  
- **Enterprise Package**: 20,000 credits - $299/month
- **Custom Package**: 50,000+ credits - Custom pricing

### 2. Credit Consumption Model
- **Video Upload/Analysis**: 10 credits per minute (heavy GPU processing)
- **Clip Generation**: 3 credits per minute (light processing)
- **Webhook Delivery**: 1 credit per delivery
- **API Status Check**: 0.1 credits per request

### 3. API Endpoints Structure

#### Authentication
- `POST /api/v1/auth/register` - Register new B2B client
- `POST /api/v1/auth/api-keys` - Generate API keys
- `DELETE /api/v1/auth/api-keys/{key_id}` - Revoke API keys

#### Credit Management
- `GET /api/v1/credits/balance` - Check credit balance
- `GET /api/v1/credits/usage` - Get usage statistics
- `POST /api/v1/credits/purchase` - Purchase credit packages
- `GET /api/v1/credits/packages` - List available packages

#### Video Processing (Core API)
- `POST /api/v1/videos/process` - Upload and process video
- `GET /api/v1/videos/{video_id}/status` - Check processing status
- `GET /api/v1/videos/{video_id}/clips` - Get generated clips
- `POST /api/v1/videos/{video_id}/download` - Download clips

#### Webhooks
- `POST /api/v1/webhooks/register` - Register webhook endpoint
- `GET /api/v1/webhooks` - List registered webhooks
- `DELETE /api/v1/webhooks/{webhook_id}` - Remove webhook

### 4. Database Schema Extensions

#### ApiClient Table
```sql
- id: UUID (primary key)
- user_id: UUID (references User.id)
- company_name: STRING
- contact_email: STRING
- api_keys: ApiKey[] (one-to-many relationship)
- webhook_url: STRING (optional)
- webhook_secret: STRING (optional)
- credit_balance: INTEGER
- monthly_quota: INTEGER
- quota_reset_date: DATETIME
- status: ENUM (active, suspended, cancelled)
- created_at: DATETIME
- updated_at: DATETIME
```

#### ApiKey Table
```sql
- id: UUID (primary key)
- client_id: UUID (references ApiClient.id)
- key_hash: STRING (hashed API key)
- key_prefix: STRING (first 8 chars for identification)
- name: STRING (user-defined name)
- permissions: JSON (array of allowed endpoints)
- last_used: DATETIME
- expires_at: DATETIME (optional)
- is_active: BOOLEAN
- created_at: DATETIME
```

#### CreditPackage Table
```sql
- id: UUID (primary key)
- name: STRING
- description: STRING
- credits_included: INTEGER
- monthly_price: DECIMAL
- yearly_price: DECIMAL
- max_monthly_quota: INTEGER
- features: JSON (array of included features)
- stripe_price_id: STRING
- is_active: BOOLEAN
- created_at: DATETIME
- updated_at: DATETIME
```

#### ApiUsage Table
```sql
- id: UUID (primary key)
- client_id: UUID (references ApiClient.id)
- api_key_id: UUID (references ApiKey.id)
- endpoint: STRING
- method: STRING
- credits_consumed: INTEGER
- request_payload_size: INTEGER
- response_payload_size: INTEGER
- processing_time_ms: INTEGER
- status_code: INTEGER
- video_id: UUID (optional)
- clip_id: UUID (optional)
- timestamp: DATETIME
- ip_address: STRING
- user_agent: STRING
```

### 5. API Authentication Flow

1. **Client Registration**: Business registers through web interface
2. **API Key Generation**: Client generates API keys with specific permissions
3. **Request Authentication**: Every API request includes `Authorization: Bearer {api_key}`
4. **Rate Limiting**: Implement rate limiting per API key (1000 requests/hour)
5. **Credit Validation**: Check sufficient credits before processing

### 6. Credit Purchase Flow

1. **Package Selection**: Client selects credit package
2. **Stripe Checkout**: Redirect to Stripe for payment
3. **Webhook Processing**: Stripe webhook updates credit balance
4. **Credit Allocation**: Credits added to client account
5. **Usage Tracking**: Real-time credit deduction during API usage

### 7. Usage Analytics & Monitoring

#### Real-time Metrics
- Credits consumed per hour/day/month
- API endpoint usage patterns
- Error rates and response times
- Top consumers by usage volume

#### Alerting System
- Low credit balance warnings (10% remaining)
- Quota exceeded notifications
- Unusual usage pattern alerts
- Failed payment notifications

### 8. Security Measures

#### API Key Security
- 256-bit random API keys
- SHA-256 hashing for storage
- Prefix-based identification (editur_live_xxx, editur_test_xxx)
- Configurable expiration dates
- Permission-based access control

#### Rate Limiting
- 1000 requests per hour per API key
- Burst allowance of 100 requests per minute
- Progressive backoff for rate limit violations

#### Webhook Security
- HMAC-SHA256 signature verification
- Retry mechanism with exponential backoff
- Delivery confirmation tracking

### 9. Admin Management Features

#### Client Management
- View all B2B clients and their usage
- Manually adjust credit balances
- Suspend/activate client accounts
- Monitor suspicious usage patterns

#### Analytics Dashboard
- Revenue tracking from B2B clients
- Credit consumption analytics
- API performance metrics
- Client growth and churn metrics

### 10. Client Dashboard Features

#### Account Overview
- Current credit balance
- Monthly quota and usage
- Next billing date
- Active API keys

#### Usage Analytics
- Historical usage graphs
- Cost breakdown by API endpoint
- Performance metrics
- Error logs and debugging info

#### Billing Management
- Upgrade/downgrade packages
- View invoice history
- Update payment methods
- Cancel subscription

### 11. Integration with External API (api.editur.ai)

#### Request Flow
1. Client uploads video via our API
2. Our system deducts credits and forwards to api.editur.ai
3. Processing happens on AWS infrastructure
4. Results forwarded back to client
5. Webhook notifications sent if configured

#### Failover & Reliability
- Request queuing for high-volume clients
- Automatic retry for failed external API calls
- Credit refund for failed processing jobs
- Status page for API availability

### 12. Pricing Strategy

#### Credit Packages
- **Starter**: 1,000 credits ($29) = $0.029 per credit
- **Professional**: 5,000 credits ($99) = $0.0198 per credit
- **Enterprise**: 20,000 credits ($299) = $0.01495 per credit
- **Custom**: 50,000+ credits - Volume discounts available

#### Additional Services
- Priority processing: +50% credit cost
- Extended storage (90 days): +$10/month
- Premium support: +$50/month
- Custom webhooks: +$25/month

### 13. Implementation Timeline

#### Phase 1 (Week 1-2): Foundation
- Database schema updates
- Basic API authentication
- Credit balance management
- Admin interface for client management

#### Phase 2 (Week 3-4): Core API
- Video processing endpoints
- Credit consumption tracking
- Usage analytics
- Basic client dashboard

#### Phase 3 (Week 5-6): Advanced Features
- Webhook system
- Rate limiting
- Advanced analytics
- Comprehensive documentation

#### Phase 4 (Week 7-8): Polish & Launch
- Security auditing
- Performance optimization
- Beta testing with select clients
- Marketing materials and launch

### 14. Success Metrics

#### Technical Metrics
- API uptime > 99.9%
- Average response time < 500ms
- Credit calculation accuracy 100%
- Zero security incidents

#### Business Metrics
- B2B revenue target: $10,000/month by month 6
- Client acquisition: 50 active B2B clients by month 6
- Customer satisfaction: > 4.5/5 average rating
- Support ticket resolution: < 24 hours average

This comprehensive system will position EditurAI as a leading B2B video processing API, providing reliable, scalable, and cost-effective solutions for businesses of all sizes.