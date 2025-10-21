#!/bin/bash
# Railway Debug Startup Script
# Provides detailed logging for Railway deployment debugging

set -e

# Enhanced logging with timestamps
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

log "=============================================="
log "RAILWAY DEPLOYMENT DEBUG - STARTUP"
log "=============================================="

# System Information
log ""
log "==> SYSTEM INFORMATION"
log "Node Version: $(node --version)"
log "NPM Version: $(npm --version)"
log "Platform: $(uname -s)"
log "Architecture: $(uname -m)"
log "Current Directory: $(pwd)"
log "User: $(whoami)"

# Environment Variables Check
log ""
log "==> ENVIRONMENT VARIABLES"
log "NODE_ENV: ${NODE_ENV:-not set}"
log "DATABASE_URL: ${DATABASE_URL:+configured (hidden)}"
log "NEXTAUTH_URL: ${NEXTAUTH_URL:-not set}"
log "NEXTAUTH_SECRET: ${NEXTAUTH_SECRET:+configured (hidden)}"
log "NEXT_PUBLIC_API_ENDPOINT: ${NEXT_PUBLIC_API_ENDPOINT:-not set}"
log "EXTERNAL_API_BASE_URL: ${EXTERNAL_API_BASE_URL:-not set}"
log "PORT: ${PORT:-not set}"
log "RAILWAY_ENVIRONMENT: ${RAILWAY_ENVIRONMENT:-not set}"
log "RAILWAY_SERVICE_NAME: ${RAILWAY_SERVICE_NAME:-not set}"

# File System Check
log ""
log "==> FILE SYSTEM CHECK"
log "Files in current directory:"
ls -lah | head -20

log ""
log "Checking critical files..."
for file in "package.json" "next.config.js" "prisma/schema.prisma"; do
    if [ -f "$file" ]; then
        log "✓ $file exists"
    else
        log "✗ $file MISSING"
    fi
done

log ""
log "Checking critical directories..."
for dir in ".next" "node_modules" "app" "prisma"; do
    if [ -d "$dir" ]; then
        log "✓ $dir exists"
        if [ "$dir" = ".next" ]; then
            log "  .next size: $(du -sh .next 2>/dev/null | cut -f1)"
            if [ -f ".next/BUILD_ID" ]; then
                log "  Build ID: $(cat .next/BUILD_ID)"
            fi
        fi
        if [ "$dir" = "node_modules" ]; then
            log "  node_modules size: $(du -sh node_modules 2>/dev/null | cut -f1)"
        fi
    else
        log "✗ $dir MISSING"
    fi
done

# Prisma Check
log ""
log "==> PRISMA CONFIGURATION"
if [ -f "prisma/schema.prisma" ]; then
    log "Prisma schema location: prisma/schema.prisma"
    log "Prisma schema size: $(wc -l < prisma/schema.prisma) lines"
fi

if [ -d "node_modules/.prisma" ]; then
    log "✓ Prisma client generated"
    ls -lah node_modules/.prisma/client/ 2>/dev/null | head -10
else
    log "✗ Prisma client NOT generated"
fi

# Database Connection Check
log ""
log "==> DATABASE CONNECTION TEST"
if [ -n "$DATABASE_URL" ]; then
    log "Attempting database connection test..."
    if npx prisma db execute --stdin <<< "SELECT 1;" 2>&1 | tee /tmp/db-connection-test.log; then
        log "✓ Database connection successful"
    else
        log "✗ Database connection failed"
        log "Error details:"
        cat /tmp/db-connection-test.log
    fi
else
    log "✗ DATABASE_URL not set, skipping connection test"
fi

# NPM Package Verification
log ""
log "==> NPM PACKAGES VERIFICATION"
log "Checking critical packages installation..."
CRITICAL_PACKAGES=("next" "@prisma/client" "react" "next-auth" "bcryptjs")
for pkg in "${CRITICAL_PACKAGES[@]}"; do
    if npm list "$pkg" > /dev/null 2>&1; then
        VERSION=$(npm list "$pkg" --depth=0 2>/dev/null | grep "$pkg" | awk '{print $2}')
        log "✓ $pkg@$VERSION"
    else
        log "✗ $pkg NOT INSTALLED"
    fi
done

# Memory and Disk Space
log ""
log "==> SYSTEM RESOURCES"
if command -v free &> /dev/null; then
    log "Memory usage:"
    free -h
fi
log "Disk usage:"
df -h . 2>/dev/null || log "Disk info not available"

# Network Check
log ""
log "==> NETWORK CONNECTIVITY"
if command -v ping &> /dev/null; then
    if ping -c 1 google.com > /dev/null 2>&1; then
        log "✓ External network connectivity OK"
    else
        log "✗ External network connectivity FAILED"
    fi
fi

# Process Information
log ""
log "==> PROCESS INFORMATION"
log "Running processes:"
ps aux | head -10

log ""
log "=============================================="
log "DEBUG INFORMATION COLLECTION COMPLETE"
log "=============================================="

# Continue with normal startup
log ""
log "Proceeding with application startup..."
exec "$@"
