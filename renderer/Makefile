.PHONY: build build-react build-ssr build-all run clean deps test

# Go 빌드
build:
	go build -o bin/renderer .

# React 클라이언트 빌드
build-react:
	cd react && npm run build

# React SSR 빌드
build-ssr:
	cd react && npm run build:ssr

# 전체 빌드 (React + SSR + Go)
build-all: build-react build-ssr build

# 개발 서버 실행
run:
	go run .

# React 개발 서버 실행
dev-react:
	cd react && npm run dev

# 정리
clean:
	rm -rf bin/
	rm -rf react/dist/
	rm -rf react/dist-ssr/
	rm -rf gateway/sock/*.rsock

# Go 의존성 설치
deps:
	go mod download
	go mod tidy

# React 의존성 설치
deps-react:
	cd react && npm install

# 모든 의존성 설치
deps-all: deps deps-react

# 테스트
test:
	go test -v ./...

# SSR 번들 확인
check-ssr:
	@if [ -f "react/dist-ssr/ssr-bundle.js" ]; then \
		echo "✓ SSR bundle exists"; \
		ls -lh react/dist-ssr/ssr-bundle.js; \
	else \
		echo "✗ SSR bundle not found. Run 'make build-ssr'"; \
		exit 1; \
	fi

# 헬스체크
health:
	@echo "Checking renderer health..."
	@curl -s http://localhost:9002/health | jq .

# 빠른 시작
quickstart: deps-all build-all
	@echo "✓ Build complete! Run 'make run' to start the renderer"

# 도움말
help:
	@echo "Anemone Renderer - Makefile 명령어"
	@echo ""
	@echo "빌드:"
	@echo "  make build         - Go 바이너리 빌드"
	@echo "  make build-react   - React 클라이언트 빌드"
	@echo "  make build-ssr     - React SSR 번들 빌드"
	@echo "  make build-all     - 전체 빌드"
	@echo ""
	@echo "실행:"
	@echo "  make run           - 렌더러 실행"
	@echo "  make dev-react     - React 개발 서버 실행"
	@echo ""
	@echo "의존성:"
	@echo "  make deps          - Go 의존성 설치"
	@echo "  make deps-react    - React 의존성 설치"
	@echo "  make deps-all      - 모든 의존성 설치"
	@echo ""
	@echo "유틸리티:"
	@echo "  make clean         - 빌드 결과물 삭제"
	@echo "  make check-ssr     - SSR 번들 확인"
	@echo "  make health        - 헬스체크"
	@echo "  make test          - 테스트 실행"
	@echo "  make quickstart    - 빠른 시작 (의존성 설치 + 빌드)"
