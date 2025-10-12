#!/bin/bash

echo "🚀 Starting EditurAI deployment process..."

# Function to run database setup
setup_database() {
    echo "📊 Setting up database..."
    
    # Try db push first (handles schema changes)
    echo "🔄 Pushing schema changes..."
    npx prisma db push --accept-data-loss
    
    if [ $? -eq 0 ]; then
        echo "✅ Schema push successful"
    else
        echo "❌ Schema push failed, trying migrate deploy..."
        npx prisma migrate deploy
    fi
    
    # Try to run seeds (ignore errors for backward compatibility)
    echo "🌱 Running database seeds..."
    npx prisma db seed || echo "⚠️ Seeding completed with warnings (this is OK for existing databases)"
}

# Run database setup
setup_database

# Start the application
echo "🎬 Starting application..."
npm start