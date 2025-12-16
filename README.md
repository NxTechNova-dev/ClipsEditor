# Editur.ai

Editur.ai is a powerful video editing web application that allows users to import, edit, and automatically generate viral clips from long-form videos. The platform includes both a web interface for individual users and a comprehensive B2B API for businesses and developers.

## Features

### Web Application
- Google authentication
- Video import and processing
- AI-powered clip generation
- **Audio Enhancement**: Noise reduction and vocal clarity (AI)
- **Music Generation**: AI-generated music tracks for videos
- **Stock Music Library**: Integrated stock music search
- Credit-based usage system
- Subscription management (Free, Paid, Lifetime plans)
- Social media scheduling
- Lifetime access landing page
- Add-on feature purchases
- User dashboard with credits tracking
- Admin panel for plan and feature management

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

#### Audio & Music
- `POST /api/enhance/audio` - Enhance audio (Denoise/Clarity)
- `POST /api/generate/music` - Generate AI music
- `GET /api/music/stock` - Search stock music library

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

## Lifetime Access Plans

Editur.ai offers flexible pricing with lifetime access options for users who want unlimited, one-time access to all features.

### Plan Types

1. **Free Plan**
   - Limited credits for basic features
   - Core video editing capabilities
   - Community support

2. **Paid Plans (Monthly/Yearly)**
   - Recurring subscription with base credits
   - Higher credit allocations
   - Priority support
   - Advanced features

3. **Lifetime Plans**
   - One-time payment for perpetual access
   - All features unlocked forever
   - Unlimited credit potential (credits still consumed)
   - Dedicated lifetime landing page (`/lifetime`)
   - Premium support included

### Lifetime Landing Page

The dedicated lifetime access page (`/lifetime`) features:
- High-converting design matching main site theme
- Dynamic pricing loaded from admin-configured plans
- Social proof and trust indicators
- 60-day money-back guarantee
- Mobile-responsive design
- Seamless checkout integration

### Add-on Feature System

Users can purchase additional features and credits through the add-on system:
- **Credit Packs**: Additional processing credits
- **Storage Upgrades**: Increased cloud storage limits
- **Premium Features**: Advanced AI capabilities
- **Priority Support**: Enhanced customer service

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

- **Frontend**: Next.js 15, React, TypeScript, Tailwind CSS, Framer Motion
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: PostgreSQL (Railway hosted)
- **Authentication**: NextAuth.js (Google OAuth)
- **Payments**: Stripe integration with webhooks
- **Deployment**: Railway with Docker
- **Video Processing**: External API integration (api.editur.ai)
- **File Storage**: AWS S3 (configurable)
- **UI Components**: Radix UI, Lucide React icons
- **Build System**: Next.js with custom optimizations

## Architecture

### Frontend
- Modern React with Next.js 15 App Router
- TypeScript for type safety
- Tailwind CSS for styling with dark theme
- Framer Motion for animations
- Responsive design with mobile-first approach
- Component-based architecture with reusable UI elements

### Backend
- API Routes for RESTful endpoints
- Prisma ORM for database management
- Credit-based usage tracking system
- Webhook system for real-time notifications (Stripe, API events)
- Multi-tenant architecture supporting free, paid, and lifetime plans
- Add-on feature purchase system

### Database Schema
- **User Management**: Authentication, profiles, subscriptions
- **Video Processing**: Upload, processing, clip generation
- **Credit System**: Usage tracking, transactions, add-on purchases
- **Plan Management**: Subscription plans, lifetime plans, feature overrides
- **B2B API**: Client management, API keys, usage analytics
- **Admin System**: Dashboard, analytics, configuration

### External Services
- Video processing via api.editur.ai (AWS-hosted)
- Stripe for payment processing and webhooks
- Google OAuth for authentication
- Railway for deployment and hosting
- PostgreSQL database (Railway managed)

## Recent Improvements

### Lifetime Access System
- Dedicated high-converting landing page with professional design
- Dynamic pricing system loaded from admin-configured plans
- Seamless integration with Stripe checkout
- Mobile-responsive design matching main site theme
- 60-day money-back guarantee prominently displayed

### Enhanced User Experience
- Dark purple/black theme for modern, professional appearance
- Consistent navigation across all pages
- Improved text contrast and readability
- Responsive design for all device sizes
- Streamlined user onboarding flow

### Credit & Monetization System
- Unified credit-based system for all video processing
- Add-on feature purchases for flexible upgrades
- Real-time credit tracking in user dashboard
- Admin controls for pricing and feature management
- Transparent usage analytics and reporting

### Build & Performance
- Docker-based deployment with FFmpeg support
- Optimized build process with error-free compilation
- Improved caching and asset loading
- Enhanced error handling and logging

## Deployment

The application is deployed on Railway with automatic deployments from the main branch.

### Production Environment
- URL: [Your Railway URL]
- Database: Railway PostgreSQL
- CDN: Railway static file serving
- SSL: Automatic HTTPS
- Build System: Docker with FFmpeg support

### Key Features in Production
- **Lifetime Landing Page**: `/lifetime` with high-converting design
- **Dynamic Pricing**: Plans auto-loaded from admin configuration
- **Credit System**: Real-time credit tracking and add-on purchases
- **Admin Dashboard**: Complete plan and feature management
- **B2B API**: Enterprise-grade API with credit-based pricing

### Environment Configuration
Ensure all production environment variables are configured in Railway:
- Database connection string
- Stripe keys (live mode)
- Google OAuth credentials
- External API endpoints
- Webhook secrets
- FFmpeg configuration for video processing

### Build Requirements
- Docker-based deployment with FFmpeg libass support
- Node.js 20 with npm
- PostgreSQL database
- Automatic SSL certificate management

