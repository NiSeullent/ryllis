# SSR 빠른 시작 가이드

이 문서는 goja 기반 SSR을 빠르게 시작하는 방법을 안내합니다.

## 1단계: 의존성 설치

### Go 의존성
```bash
cd /srv/ryllis/renderer
go mod tidy
```

### React 의존성
```bash
cd /srv/ryllis/renderer/react
npm install
```

또는 Makefile 사용:
```bash
cd /srv/ryllis/renderer
make deps-all
```

## 2단계: React 빌드

### SSR 번들 빌드
```bash
cd /srv/ryllis/renderer/react
npm run build:ssr
```

이 명령은 `dist-ssr/ssr-bundle.js` 파일을 생성합니다.

### 클라이언트 빌드 (선택사항)
```bash
npm run build
```

### 전체 빌드
```bash
npm run build:all
```

## 3단계: 렌더러 실행

```bash
cd /srv/ryllis/renderer
go run .
```

또는 빌드 후 실행:
```bash
make build
./bin/renderer
```

## 4단계: SSR 테스트

렌더러가 실행되면 다음과 같은 로그가 표시됩니다:

```
Starting Anemone Renderer...
Initializing SSR engine...
SSR engine initialized successfully
Renderer socket created: 127.0.0.1:9002
Renderer started successfully
```

### API 테스트

헬스체크:
```bash
curl http://localhost:9002/health
```

SSR 렌더링:
```bash
curl -X POST http://localhost:9002/ssr/render \
  -H "Content-Type: application/json" \
  -d '{"url": "/"}'
```

## 트러블슈팅

### 문제: SSR 번들을 찾을 수 없음
**해결**: SSR 빌드를 실행하세요
```bash
cd react && npm run build:ssr
```

### 문제: goja 의존성 에러
**해결**: Go 모듈을 업데이트하세요
```bash
go mod tidy
go mod download
```

### 문제: React 빌드 실패
**해결**: node_modules를 재설치하세요
```bash
cd react
rm -rf node_modules package-lock.json
npm install
```

## 개발 워크플로우

1. **React 개발**: `cd react && npm run dev`
2. **SSR 빌드**: `npm run build:ssr`
3. **렌더러 재로드**: API 호출 또는 재시작
4. **테스트**: `curl` 또는 브라우저로 확인

## 다음 단계

- [README.md](./README.md): 전체 문서
- [Makefile](./Makefile): 빌드 명령어
- [ssr.go](./ssr.go): SSR 엔진 구현

## 지원

문제가 발생하면 GitHub Issues에 보고해주세요.

