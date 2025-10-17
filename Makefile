.PHONY: all build clean run stop help typebuild docs validate build-cli
# 기본 타겟
all: build

# 빌드
build: build-engine build-renderer build-gateway build-cli

build-engine:
	@echo "Building engine..."
	@cd engine && go mod tidy && go build -o ../bin/anemone-engine

build-cli:
	@echo "Building Anemone CLI..."
	@cd bin && go mod tidy && go build -o anemone-cli anemone-cli.go

build-renderer:
	@echo "Building React project..."
	@cd renderer && make build
	@echo "Building renderer Go binary..."
	@cd renderer && go mod tidy && go build -o ../bin/anemone-renderer

build-gateway:
	@echo "Building gateway..."
	@cd gateway && go mod tidy && go build -o ../bin/anemone-gateway

# 실행
run: run-engine run-renderer run-gateway

run-engine:
	@echo "Starting engine..."
	@DATABASE_URL=$(DATABASE_URL) ./bin/anemone-engine &

run-renderer:
	@echo "Starting renderer..."
	@sleep 2
	@./bin/anemone-renderer &

run-gateway:
	@echo "Starting gateway..."
	@sleep 2
	@./bin/anemone-gateway

# 정지
stop:
	@echo "Stopping all services..."
	@pkill -f anemone-engine || true
	@pkill -f anemone-renderer || true
	@pkill -f anemone-gateway || true
	@rm -f gateway/sock/*.rsock

# 클린
clean:
	@echo "Cleaning..."
	@rm -rf bin/
	@rm -f gateway/sock/*.rsock
	@cd engine && go clean
	@cd renderer && make clean && go clean
	@cd gateway && go clean

# 테스트
test:
	@echo "Running tests..."
	@cd engine && go test ./...
	@cd renderer && go test ./...
	@cd gateway && go test ./...

# 로그와 함께 실행
run-with-logs:
	@echo "Creating logs directory..."
	@mkdir -p logs
	@echo "Starting engine with logs..."
	@DATABASE_URL=$(DATABASE_URL) ./bin/anemone-engine > logs/engine.log 2>&1 &
	@sleep 2
	@echo "Starting renderer with logs..."
	@./bin/anemone-renderer > logs/renderer.log 2>&1 &
	@sleep 2
	@echo "Starting gateway with logs..."
	@./bin/anemone-gateway > logs/gateway.log 2>&1 &
	@sleep 2
	@echo "All services started. Check logs/ directory for output."
	@echo "Gateway listening on http://localhost:8080"

# 개발 모드 (자동 재시작)
dev:
	@echo "Starting in development mode..."
	@make stop
	@make build
	@make run-with-logs

# 타입빌드 (Go → TypeScript)
typebuild:
	@echo "Running type build..."
	@./bin/anemone-cli typebuild

# OpenAPI 문서 생성
docs:
	@echo "Generating OpenAPI documentation..."
	@./bin/anemone-cli docs

# 라우트 검증
validate:
	@echo "Validating routes..."
	@./bin/anemone-cli validate

# 개발용: 빌드 + 타입빌드
dev-full: build typebuild
	@echo "Full development build completed!"

# 도움말
help:
	@echo "Anemone Makefile"
	@echo ""
	@echo "사용법:"
	@echo "  make [target]"
	@echo ""
	@echo "타겟:"
	@echo "  all            - 모든 모듈 빌드 (기본)"
	@echo "  build          - 모든 모듈 빌드"
	@echo "  build-cli      - CLI 도구 빌드"
	@echo "  run            - 모든 서비스 시작"
	@echo "  run-with-logs  - 로그와 함께 모든 서비스 시작"
	@echo "  stop           - 모든 서비스 정지"
	@echo "  clean          - 빌드 파일 삭제"
	@echo "  test           - 테스트 실행"
	@echo "  dev            - 개발 모드 (재빌드 + 재시작 + 로그)"
	@echo "  dev-full       - 전체 개발 빌드 (빌드 + 타입빌드)"
	@echo ""
	@echo "Framework 도구:"
	@echo "  typebuild      - Go 타입을 TypeScript로 변환"
	@echo "  docs           - OpenAPI 문서 생성"
	@echo "  validate       - .ruststx 라우트 파일 검증"
	@echo ""
	@echo "  help           - 이 도움말 표시"

