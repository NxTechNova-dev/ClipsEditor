#!/bin/bash

# Railway Background Database Setup Script
echo "🚀 Starting application with background database setup..."

# Start the Next.js application in the background
npm start &
APP_PID=$!

# Wait a moment for the app to start
sleep 5

# Run database setup in background
echo "🔄 Starting background database setup..."
(
    # Set error handling for this subshell
    set -e
    
    echo "📍 Running in Railway production environment"
    echo "DATABASE_URL exists: $([ -n "$DATABASE_URL" ] && echo "yes" || echo "no")"
    
    # Wait for database to be ready
    echo "⏳ Waiting for database connection..."
    npx prisma db pull --force || echo "⚠️ DB pull failed, continuing..."
    
    # Generate Prisma client first
    echo "⚙️ Generating Prisma client..."
    npx prisma generate
    
    # Deploy migrations (safely in production - NEVER reset)
    echo "🚀 Deploying migrations..."
    if npx prisma migrate deploy; then
        echo "✅ Migrations deployed successfully"
    else
        echo "❌ Migration deploy failed - continuing without migrations"
        echo "⚠️  WARNING: Database schema may be out of sync"
    fi
    
    # Seed the database
    echo "🌱 Seeding database..."
    npx ts-node --compiler-options '{"module":"CommonJS"}' prisma/seed.ts || {
        echo "❌ Direct seeding failed, trying npm run seed..."
        npm run seed
    }
    
    echo "✅ Background database setup complete!"
) &

# Wait for the application process
wait $APP_PID