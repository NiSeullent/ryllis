#!/bin/bash

# 인증 시스템 데이터베이스 마이그레이션 스크립트
# Nyase Note - Anemone Framework

set -e

# 색상 정의
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 데이터베이스 연결 설정
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-postgres}"
DB_NAME="${DB_NAME:-blogs}"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Nyase Note - Auth System Migration${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

echo -e "${YELLOW}Database Connection:${NC}"
echo "  Host: $DB_HOST"
echo "  Port: $DB_PORT"
echo "  User: $DB_USER"
echo "  Database: $DB_NAME"
echo ""

# PostgreSQL 설치 확인
if ! command -v psql &> /dev/null; then
    echo -e "${RED}Error: PostgreSQL client (psql) is not installed.${NC}"
    exit 1
fi

# 데이터베이스 연결 테스트
echo -e "${YELLOW}Testing database connection...${NC}"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -c "SELECT version();" > /dev/null 2>&1

if [ $? -ne 0 ]; then
    echo -e "${RED}Error: Cannot connect to database.${NC}"
    echo "Please check your database connection settings."
    exit 1
fi

echo -e "${GREEN}✓ Database connection successful${NC}"
echo ""

# 마이그레이션 실행 확인
read -p "Do you want to proceed with the migration? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ] && [ "$CONFIRM" != "y" ]; then
    echo -e "${YELLOW}Migration cancelled.${NC}"
    exit 0
fi

echo ""
echo -e "${YELLOW}Running migration...${NC}"

# 마이그레이션 SQL 실행
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -f db_migration_auth.sql

if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✓ Migration completed successfully!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo -e "${YELLOW}Default accounts created:${NC}"
    echo "  Admin:"
    echo "    Username: admin"
    echo "    Password: admin123"
    echo ""
    echo "  Moderator:"
    echo "    Username: moderator"
    echo "    Password: admin123"
    echo ""
    echo "  Test User:"
    echo "    Username: testuser"
    echo "    Password: admin123"
    echo ""
    echo -e "${RED}⚠️  IMPORTANT: Please change these default passwords immediately!${NC}"
    echo ""
    echo -e "${YELLOW}Next steps:${NC}"
    echo "  1. Update Go dependencies: cd engine && go mod tidy"
    echo "  2. Rebuild the engine: make build-engine"
    echo "  3. Restart the services: ./start.sh"
    echo ""
else
    echo ""
    echo -e "${RED}========================================${NC}"
    echo -e "${RED}✗ Migration failed!${NC}"
    echo -e "${RED}========================================${NC}"
    echo ""
    echo "Please check the error messages above."
    exit 1
fi

