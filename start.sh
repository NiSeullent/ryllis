#!/bin/bash

cd /srv/ryllis
make all
# 이전 프로세스 종료
pkill -9 anemone-engine 2>/dev/null
pkill -9 anemone-renderer 2>/dev/null
pkill -9 anemone-gateway 2>/dev/null
pkill -9 -f anemone 2>/dev/null
# 로그 디렉토리 생성
mkdir -p logs

# Engine 시작
echo "Starting Engine..."
./bin/anemone-engine > logs/engine.log 2>&1 &
ENGINE_PID=$!
echo "Engine started (PID: $ENGINE_PID)"
sleep 2

# Renderer 시작
echo "Starting Renderer..."
./bin/anemone-renderer > logs/renderer.log 2>&1 &
RENDERER_PID=$!
echo "Renderer started (PID: $RENDERER_PID)"
sleep 1

# Gateway 시작
echo "Starting Gateway..."
./bin/anemone-gateway > logs/gateway.log 2>&1 &
GATEWAY_PID=$!
echo "Gateway started (PID: $GATEWAY_PID)"
sleep 2

# 프로세스 확인
echo ""
echo "=== Process Status ==="
ps aux | grep anemone- | grep -v grep

echo ""
echo "=== Engine Log ==="
tail -10 logs/engine.log

echo ""
echo "=== Renderer Log ==="
tail -10 logs/renderer.log

echo ""
echo "=== Gateway Log ==="
tail -10 logs/gateway.log

echo ""
echo "=== Testing Website ==="
curl -s http://localhost:8080/ | head -20

