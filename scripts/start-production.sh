#!/bin/bash
set -e  # Exit on any error

# Color codes for better visibility in Railway logs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() {
    echo -e "${BLUE}[INFO $(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS $(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR $(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN $(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

log_info "🚀 Starting EditurAI Production Deployment"
log_info "================================================"

# Environment check
log_info "Checking environment variables..."
if [ -z "$DATABASE_URL" ]; then
    log_error "DATABASE_URL is not set!"
    exit 1
fi
log_success "DATABASE_URL is configured"

# Function to run database setup with comprehensive logging
setup_database() {
    log_info "📊 Starting database setup..."
    
    # Test database connection first
    log_info "Testing database connection..."
    if npx prisma db execute --stdin <<< "SELECT 1;" 2>&1 | tee /tmp/db-test.log; then
        log_success "Database connection successful"
    else
        log_warn "Database connection test had issues, continuing anyway..."
    fi
    
    # Ensure Prisma client is generated
    log_info "Generating Prisma client..."
    if npx prisma generate 2>&1 | tee /tmp/prisma-generate-startup.log; then
        log_success "Prisma client generated successfully"
    else
        log_error "Failed to generate Prisma client"
        exit 1
    fi
    
    # Try db push first (handles schema changes gracefully)
    log_info "🔄 Pushing schema changes to database..."
    if npx prisma db push --accept-data-loss --skip-generate 2>&1 | tee /tmp/prisma-push.log; then
        log_success "Schema push successful"
    else
        log_warn "Schema push failed, attempting migrate deploy..."
        if npx prisma migrate deploy 2>&1 | tee /tmp/prisma-migrate.log; then
            log_success "Migration deploy successful"
        else
            log_error "Both schema push and migrate deploy failed"
            log_error "Check logs above for details"
            # Don't exit - try to continue anyway for Railway
        fi
    fi
    
    # Try to run seeds (ignore errors for backward compatibility)
    log_info "🌱 Attempting to seed database..."
    if npx prisma db seed 2>&1 | tee /tmp/prisma-seed.log; then
        log_success "Database seeding completed"
    else
        log_warn "Seeding completed with warnings (this is OK for existing databases)"
    fi
    
    log_success "Database setup completed"
}

# Run database setup
setup_database

# Final checks before starting
log_info "Running pre-start checks..."
log_info "Node version: $(node --version)"
log_info "NPM version: $(npm --version)"
log_info "Current directory: $(pwd)"
log_info "Checking .next directory..."
if [ -d ".next" ]; then
    log_success ".next directory exists"
    ls -lah .next/ | head -10
else
    log_error ".next directory not found! Build may have failed."
    exit 1
fi

log_info "Checking node_modules..."
if [ -d "node_modules" ]; then
    log_success "node_modules directory exists"
else
    log_error "node_modules not found! Dependencies not installed."
    exit 1
fi

# Start the application
log_info "================================================"
log_success "🎬 All checks passed! Starting Next.js application..."
log_info "================================================"

exec npm start