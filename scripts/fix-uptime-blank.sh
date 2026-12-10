#!/bin/bash

# Script to fix blank uptime monitoring data
# This script helps diagnose and fix the issue

echo "🔍 TelemetryFlow Uptime Monitoring - Troubleshooting Script"
echo "============================================================"
echo ""

# Check if backend is running
echo "1️⃣ Checking if backend is running..."
if curl -s http://localhost:3000/health > /dev/null 2>&1; then
    echo "   ✅ Backend is running on port 3000"
else
    echo "   ❌ Backend is NOT running"
    echo "   💡 Start backend with: cd backend && npm run start:dev"
    exit 1
fi

# Check database connection
echo ""
echo "2️⃣ Checking database..."
if psql -h localhost -U postgres -d telemetryflow_db -c "SELECT 1" > /dev/null 2>&1; then
    echo "   ✅ PostgreSQL is accessible"
else
    echo "   ⚠️  Cannot connect to PostgreSQL"
    echo "   💡 Make sure PostgreSQL is running: docker-compose up -d postgres"
fi

# Check if uptime_monitors table exists and has data
echo ""
echo "3️⃣ Checking uptime_monitors table..."
MONITOR_COUNT=$(psql -h localhost -U postgres -d telemetryflow_db -t -c "SELECT COUNT(*) FROM uptime_monitors WHERE deleted_at IS NULL" 2>/dev/null | tr -d ' ')

if [ -z "$MONITOR_COUNT" ]; then
    echo "   ❌ Cannot query uptime_monitors table"
    echo "   💡 Run migrations: cd backend && npm run migration:run"
elif [ "$MONITOR_COUNT" -eq "0" ]; then
    echo "   ⚠️  Table exists but NO monitors found"
    echo "   💡 Run seeds: cd backend && npm run seed:run"
else
    echo "   ✅ Found $MONITOR_COUNT monitors in database"
fi

# Check frontend configuration
echo ""
echo "4️⃣ Checking frontend configuration..."
if [ -f "frontend/.env" ]; then
    USE_MOCK=$(grep "TELEMETRYFLOW_USE_MOCK" frontend/.env | cut -d'=' -f2)
    echo "   📝 TELEMETRYFLOW_USE_MOCK=$USE_MOCK"
    
    if [ "$USE_MOCK" = "false" ]; then
        echo "   ℹ️  Frontend is configured to use REAL API"
        echo "   💡 You need to login first to get JWT token"
        echo "   💡 Or set TELEMETRYFLOW_USE_MOCK=true for mock data"
    else
        echo "   ℹ️  Frontend is configured to use MOCK data"
    fi
else
    echo "   ⚠️  frontend/.env not found"
fi

# Test API endpoint with auth
echo ""
echo "5️⃣ Testing API endpoint..."
RESPONSE=$(curl -s -w "\n%{http_code}" http://localhost:3000/api/v2/uptime/monitors?limit=1 2>&1)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)

if [ "$HTTP_CODE" = "401" ]; then
    echo "   ⚠️  API returns 401 Unauthorized"
    echo "   💡 This is expected - you need to login first"
    echo ""
    echo "   📋 Solutions:"
    echo "      A) Use mock mode: Set TELEMETRYFLOW_USE_MOCK=true in frontend/.env"
    echo "      B) Login via frontend UI to get JWT token"
    echo "      C) Use the seeded demo account:"
    echo "         Email:    demo.telemetryflow@telemetryflow.id"
    echo "         Password: the value of SEED_DEFAULT_PASSWORD from your .env"
elif [ "$HTTP_CODE" = "200" ]; then
    echo "   ✅ API is accessible and returns data"
else
    echo "   ❌ API returns HTTP $HTTP_CODE"
fi

echo ""
echo "============================================================"
echo "🎯 Recommended Actions:"
echo ""
echo "For Development (Quick Fix):"
echo "  1. Edit frontend/.env"
echo "  2. Set: TELEMETRYFLOW_USE_MOCK=true"
echo "  3. Restart frontend: cd frontend && npm run dev"
echo ""
echo "For Production/Testing with Real API:"
echo "  1. Ensure backend is running: cd backend && npm run start:dev"
echo "  2. Run database seeds: cd backend && npm run seed:run"
echo "  3. Login via frontend UI (http://localhost:3101)"
echo "  4. Navigate to Monitoring > Uptime"
echo ""
