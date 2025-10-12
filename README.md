# Editur.ai

Editur.ai is a powerful video editing web application that allows users to import, edit, and automatically generate viral clips from long-form videos. The platform includes both a web interface for individual users and a comprehensive B2B API for businesses and developers.

## Features

### Web Application
- Google authentication
- Video import and processing
- AI-powered clip generation
- Credit-based usage system
- Subscription management
- Social media scheduling

### B2B API System
- RESTful API for video processing
- Credit-based pricing model
- API key authentication
- Real-time webhooks
- Usage analytics and monitoring
- Multiple pricing tiers
- Enterprise-grade security

## Installation

Follow these steps to set up and run the project on your local machine:

### 1. Install Dependencies

Run the following command to install all required dependencies:

```sh
npm install
```

### 2. Set Up Environment Variables

Create a `.env` file in the root directory and configure the following environment variables:

```
# Authentication
AUTH_SECRET=your-auth-secret-here-this-random
GOOGLE_CLIENT_ID=your-google-client-id-here
GOOGLE_CLIENT_SECRET=your-google-client-secret-key
NEXTAUTH_SECRET=your-random-secret-key
NEXTAUTH_URL=http://localhost:3000

# Database
DATABASE_URL=postgresql://username:password@localhost:5432/editur_db

# Stripe (for payments)
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# External API (for video processing)
API_ENDPOINT=https://api.editur.ai
```

### 3. Set Up Database

Run the following commands to set up the database:

```sh
# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma db push

# Seed the database with initial data (optional)
npx prisma db seed
```

### 4. Run the Dev Server

Start the local development server by running:

```sh
npm run dev
```

Then, open your browser and navigate to:

```
http://localhost:3000
```

## B2B API System

Editur.ai includes a comprehensive B2B API system that allows businesses and developers to integrate our video processing capabilities into their applications.

### API Features

- **Credit-based Pricing**: Pay only for what you use with transparent credit consumption
- **API Key Authentication**: Secure access with multiple API keys per client
- **Real-time Webhooks**: Get notified when processing completes
- **Usage Analytics**: Detailed insights into API usage and performance
- **Rate Limiting**: Built-in protection against abuse
- **Multiple Pricing Tiers**: From starter to enterprise packages

### Credit Packages

1. **Starter Package** - $29/month
   - 1,000 credits included
   - Up to 5,000 API requests
   - Email support

2. **Professional Package** - $99/month
   - 5,000 credits included
   - Up to 25,000 API requests
   - Priority support + webhooks

3. **Enterprise Package** - $299/month
   - 20,000 credits included
   - Up to 100,000 API requests
   - Dedicated support + SLA

4. **Custom Package** - Custom pricing
   - 50,000+ credits
   - Unlimited requests
   - White-label options

### Credit Consumption

- **Video Upload/Analysis**: 10 credits per minute
- **Clip Generation**: 3 credits per minute
- **API Status Check**: 0.1 credits per request
- **Webhook Delivery**: 1 credit per delivery

### API Endpoints

#### Authentication
- `POST /api/v1/auth/register` - Register API client
- `POST /api/v1/auth/api-keys` - Generate API keys
- `GET /api/v1/auth/api-keys` - List API keys

#### Credit Management
- `GET /api/v1/credits/balance` - Check credit balance
- `GET /api/v1/credits/usage` - Get usage statistics
- `GET /api/v1/credits/packages` - List available packages

#### Video Processing
- `POST /api/v1/videos/process` - Upload and process video
- `GET /api/v1/videos/{id}/status` - Check processing status
- `GET /api/v1/videos/{id}/clips` - Get generated clips

### Quick Start

1. **Register**: Create a business account
2. **Purchase**: Select a credit package
3. **Generate**: Create API keys
4. **Integrate**: Use our API to process videos

```javascript
// Example API usage
const response = await fetch('/api/v1/videos/process', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer editur_live_your_api_key_here'
  },
  body: formData // Video file + parameters
});
```

For complete API documentation, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

### Admin Features

Administrators can:
- Manage B2B clients and their API usage
- Monitor system performance and analytics
- Configure credit packages and pricing
- Handle billing and subscription management
- Set up webhook endpoints and notifications

### Database Schema

The B2B API system extends the existing database with new models:
- `ApiClient` - B2B client information
- `ApiKey` - API authentication keys
- `CreditPackage` - Available pricing tiers
- `ApiUsage` - Usage tracking and analytics
- `ApiCreditTransaction` - Credit transaction history
- `WebhookDelivery` - Webhook delivery tracking

## Technologies Used

- **Frontend**: Next.js 15, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: PostgreSQL
- **Authentication**: NextAuth.js (Google OAuth)
- **Payments**: Stripe integration
- **Deployment**: Railway
- **Video Processing**: External API integration (api.editur.ai)
- **File Storage**: AWS S3 (configurable)

## Architecture

### Frontend
- Modern React with Next.js 15 App Router
- TypeScript for type safety
- Tailwind CSS for styling
- Framer Motion for animations

### Backend
- API Routes for RESTful endpoints
- Prisma for database management
- Credit-based usage tracking
- Webhook system for real-time notifications

### External Services
- Video processing via api.editur.ai (AWS-hosted)
- Stripe for payment processing
- Google OAuth for authentication
- Railway for deployment and hosting

## Deployment

The application is deployed on Railway with automatic deployments from the main branch.

### Production Environment
- URL: [Your Railway URL]
- Database: Railway PostgreSQL
- CDN: Railway static file serving
- SSL: Automatic HTTPS

### Environment Configuration
Ensure all production environment variables are configured in Railway:
- Database connection string
- Stripe keys (live mode)
- Google OAuth credentials
- External API endpoints
- Webhook secrets

