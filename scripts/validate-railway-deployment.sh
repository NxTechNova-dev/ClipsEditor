#!/bin/bash
# Railway Deployment Validation Script
# This script validates that all requirements for Railway deployment are met

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

ERRORS=0
WARNINGS=0

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

log_error() {
    echo -e "${RED}[✗]${NC} $1"
    ((ERRORS++))
}

log_warn() {
    echo -e "${YELLOW}[!]${NC} $1"
    ((WARNINGS++))
}

echo "================================================"
log_info "Railway Deployment Validation"
echo "================================================"
echo ""

# Check 1: package.json exists
log_info "Checking package.json..."
if [ -f "package.json" ]; then
    log_success "package.json found"
else
    log_error "package.json not found"
fi

# Check 2: Prisma schema exists
log_info "Checking Prisma schema..."
if [ -f "prisma/schema.prisma" ]; then
    log_success "Prisma schema found"
else
    log_error "Prisma schema not found"
fi

# Check 3: Required scripts exist
log_info "Checking required scripts..."
REQUIRED_SCRIPTS=("build" "start" "start:safe" "ensure-admin" "postinstall")
for script in "${REQUIRED_SCRIPTS[@]}"; do
    if grep -q "\"$script\":" package.json; then
        log_success "Script '$script' found"
    else
        log_error "Script '$script' missing in package.json"
    fi
done

# Check 4: Start script has proper permissions
log_info "Checking script permissions..."
if [ -f "scripts/start-production.sh" ]; then
    if [ -x "scripts/start-production.sh" ]; then
        log_success "start-production.sh is executable"
    else
        log_warn "start-production.sh is not executable, fixing..."
        chmod +x scripts/start-production.sh
        log_success "Fixed permissions for start-production.sh"
    fi
else
    log_error "scripts/start-production.sh not found"
fi

# Check 5: Railway config files
log_info "Checking Railway configuration..."
if [ -f "railway.json" ]; then
    log_success "railway.json found"
    # Validate JSON
    if command -v jq &> /dev/null; then
        if jq empty railway.json 2>/dev/null; then
            log_success "railway.json is valid JSON"
        else
            log_error "railway.json is invalid JSON"
        fi
    else
        log_warn "jq not installed, skipping JSON validation"
    fi
else
    log_warn "railway.json not found (using default config)"
fi

if [ -f "nixpacks.toml" ]; then
    log_success "nixpacks.toml found"
else
    log_warn "nixpacks.toml not found (will use default nixpacks config)"
fi

# Check 6: Next.js config
log_info "Checking Next.js configuration..."
if [ -f "next.config.js" ] || [ -f "next.config.ts" ]; then
    log_success "Next.js config found"
else
    log_error "Next.js config not found"
fi

# Check 7: API health check endpoint
log_info "Checking health check endpoint..."
if [ -f "app/api/ping/route.ts" ]; then
    log_success "Health check endpoint (/api/ping) found"
else
    log_error "Health check endpoint missing"
fi

# Check 8: Environment variable references
log_info "Checking environment variable usage..."
ENV_VARS=("DATABASE_URL" "NEXTAUTH_SECRET" "NEXTAUTH_URL")
for var in "${ENV_VARS[@]}"; do
    if grep -r "process.env.$var" --include="*.ts" --include="*.js" . > /dev/null 2>&1; then
        log_success "Found references to $var"
    else
        log_warn "No references found for $var (may not be used)"
    fi
done

# Check 9: Dependencies
log_info "Checking critical dependencies..."
CRITICAL_DEPS=("@prisma/client" "next" "react" "next-auth" "bcryptjs")
for dep in "${CRITICAL_DEPS[@]}"; do
    if grep -q "\"$dep\":" package.json; then
        log_success "Dependency '$dep' found"
    else
        log_error "Critical dependency '$dep' missing"
    fi
done

# Check 10: Build output
log_info "Checking build output..."
if [ -d ".next" ]; then
    log_success ".next directory exists (previous build successful)"
    if [ -f ".next/BUILD_ID" ]; then
        BUILD_ID=$(cat .next/BUILD_ID)
        log_info "Build ID: $BUILD_ID"
    fi
else
    log_warn ".next directory not found (no previous build)"
fi

# Check 11: Node modules
log_info "Checking node_modules..."
if [ -d "node_modules" ]; then
    log_success "node_modules exists"
    if [ -d "node_modules/.prisma" ]; then
        log_success "Prisma client generated"
    else
        log_warn "Prisma client not generated in node_modules"
    fi
else
    log_warn "node_modules not found (dependencies not installed)"
fi

# Summary
echo ""
echo "================================================"
log_info "Validation Summary"
echo "================================================"
echo ""

if [ $ERRORS -eq 0 ]; then
    log_success "All critical checks passed!"
else
    log_error "Found $ERRORS error(s)"
fi

if [ $WARNINGS -gt 0 ]; then
    log_warn "Found $WARNINGS warning(s)"
fi

echo ""
if [ $ERRORS -eq 0 ]; then
    log_success "✨ Ready for Railway deployment!"
    exit 0
else
    log_error "❌ Fix errors before deploying to Railway"
    exit 1
fi
