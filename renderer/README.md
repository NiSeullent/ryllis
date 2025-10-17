# Anemone Renderer - SSR 가이드

Anemone 프레임워크의 렌더러는 goja를 사용하여 React 애플리케이션의 서버 사이드 렌더링(SSR)을 지원합니다.

## 특징

- **goja 기반 SSR**: 순수 Go 환경에서 JavaScript 실행
- **ES5 호환성**: goja는 ES5.1을 완벽하게 지원
- **Hot Reload**: 개발 중 SSR 번들 실시간 재로드
- **템플릿 기반**: Go HTML 템플릿과 React SSR 결합

## 빌드 방법

### 1. 클라이언트 빌드
```bash
cd renderer/react
npm run build
```

### 2. SSR 빌드
```bash
cd renderer/react
npm run build:ssr
```

### 3. 전체 빌드
```bash
cd renderer/react
npm run build:all
```

## SSR 동작 방식

### 1. Vite 빌드 설정 (`vite.config.js`)
- SSR 모드에서는 `entry-server.jsx`를 진입점으로 사용
- ES2015 타겟으로 transpile (goja 호환성)
- IIFE 형식으로 번들링하여 단일 파일 생성

### 2. SSR 엔트리 (`entry-server.jsx`)
```javascript
export function render(url, context) {
  // StaticRouter를 사용한 서버 사이드 렌더링
  return renderToString(<App />)
}
```

### 3. Go SSR 엔진 (`ssr.go`)
```go
engine := NewSSREngine()
html, err := engine.Render("/blog")
```

## API 엔드포인트

### SSR 렌더링
```
POST /ssr/render
{
  "url": "/blog/123"
}
```

### SSR 엔진 재로드 (개발용)
```
POST /ssr/reload
```

### 헬스체크
```
GET /health
```

## 환경 변수

- `ANEMONE_SSR_BUNDLE`: SSR 번들 파일 경로 (기본: `./renderer/react/dist-ssr/ssr-bundle.js`)
- `ANEMONE_TEMPLATES_PATH`: 템플릿 디렉토리 경로 (기본: `./renderer/react/dist`)

## 개발 워크플로우

1. React 앱 개발
2. SSR 빌드: `npm run build:ssr`
3. 렌더러 재시작 또는 `/ssr/reload` 호출
4. SSR 확인

## 제한사항

### goja의 제한사항
- ES5.1 지원 (ES6+ 기능은 transpile 필요)
- `setTimeout`, `setInterval`은 더미 구현
- DOM API는 제한적 (React의 `renderToString`은 지원)

### 권장사항
- 브라우저 전용 API는 클라이언트에서만 사용
- `useEffect`에서 브라우저 API 호출
- SSR에서는 `window`, `document` 접근 금지

## 트러블슈팅

### SSR 번들을 찾을 수 없음
```bash
cd renderer/react
npm run build:ssr
```

### goja 실행 에러
- Babel 설정 확인 (`.babelrc`)
- ES5 호환성 확인
- 콘솔 로그로 디버깅: `[SSR Console]` 접두사 확인

### Hydration 불일치
- 클라이언트와 서버의 렌더링 결과가 동일한지 확인
- 초기 상태(`__INITIAL_STATE__`) 확인
- React DevTools로 컴포넌트 트리 비교

## 성능 최적화

1. **번들 크기 최소화**: 필요한 컴포넌트만 SSR
2. **캐싱**: 자주 사용되는 페이지는 캐싱
3. **스트리밍**: 큰 페이지는 스트리밍 렌더링 고려

## 다음 단계

- [ ] React 18 스트리밍 SSR 지원
- [ ] 정적 사이트 생성 (SSG)
- [ ] Incremental Static Regeneration (ISR)
- [ ] Edge SSR

