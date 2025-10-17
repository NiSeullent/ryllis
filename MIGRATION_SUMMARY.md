# v8go → quickjs-go 마이그레이션 완료

## 📋 변경 사항

### 1. JavaScript 엔진 교체
- **이전**: `rogchap.com/v8go v0.9.0` (CGO 기반)
- **이후**: `github.com/buke/quickjs-go v0.6.2` (순수 Go)

### 2. 주요 장점
✅ **CGO 의존성 제거** - 빌드 속도 향상, 크로스 컴파일 용이  
✅ **경량화** - QuickJS는 V8보다 가벼움  
✅ **ES6+ 지원** - import/export, Promise, async/await  
✅ **바이트코드 컴파일** - 스크립트 사전 컴파일 가능  

## 🔧 구현된 기능

### SSR (Server-Side Rendering)
- ✅ React 컴포넌트를 서버에서 HTML로 렌더링
- ✅ Tailwind CSS 정상 작동
- ✅ SEO 최적화 (완전한 HTML 마크업)
- ✅ 모든 페이지 SSR 지원: `/`, `/blog`, `/wiki`, `/login`, `/register`

### 서버 액션 (Server Actions)
```
Browser → Gateway → Renderer → Engine → Database
                       ↓
                   QuickJS SSR
                       ↓
                 HTML with Data
```

#### 데이터 흐름
1. **Renderer** → **Engine**으로 데이터 요청 (RSock)
2. **Engine** → **PostgreSQL**에서 데이터 조회
3. **Renderer** → QuickJS에 데이터 주입
4. **QuickJS** → React SSR 렌더링
5. **HTML** → `window.__SERVER_DATA__`에 데이터 포함

#### 지원 페이지
- `/` - 최근 블로그 글 + 위키 문서
- `/blog` - 블로그 목록
- `/blog/:id` - 블로그 상세
- `/wiki` - 위키 목록
- `/wiki/:slug` - 위키 상세

### Hybrid Component 패턴
```jsx
function Page({ initialData = [] }) {
  const [data, setData] = useState(initialData)
  const [isClient, setIsClient] = useState(false)
  
  useEffect(() => {
    setIsClient(true)
    // 초기 데이터 없으면 클라이언트에서 fetch
    if (initialData.length === 0) {
      fetchData()
    }
  }, [])
  
  return (
    <div>
      {/* SSR과 클라이언트 모두 렌더링 */}
      <StaticContent data={data} />
      
      {/* 클라이언트에서만 렌더링 */}
      {isClient && <InteractiveWidget />}
    </div>
  )
}
```

### 로그인 시스템
- ✅ 로그인/회원가입 페이지 SSR 지원
- ✅ "로그인 상태 유지" 기능
  - 체크: `localStorage` (영구)
  - 체크 안함: `sessionStorage` (세션)
- ✅ 자동 로그인 (페이지 새로고침 시)
- ✅ 토큰 유효성 검증
- ✅ 헤더 로그인 상태 표시 (클라이언트 hydration 후)

## 📂 변경된 파일

### Go 파일
- `renderer/go.mod` - quickjs-go 의존성
- `renderer/ssr.go` - SSR 엔진 완전 재작성
- `renderer/main.go` - 서버 액션 구현
- `gateway/main.go` - SSR 통합, 정적 파일 판별 개선

### React 파일
- `src/entry-server.jsx` - 서버 데이터 주입 로직
- `src/entry-server-app.jsx` - SSR용 App (isClient 플래그)
- `src/App.jsx` - 클라이언트 App (서버 데이터 사용)
- `src/pages/HomePage.jsx` - Hybrid 컴포넌트
- `src/pages/BlogList.jsx` - Hybrid 컴포넌트
- `src/pages/BlogDetail.jsx` - Hybrid 컴포넌트
- `src/pages/WikiList.jsx` - Hybrid 컴포넌트
- `src/pages/WikiDetail.jsx` - Hybrid 컴포넌트
- `src/pages/auth/LoginPage.jsx` - SSR 호환
- `src/pages/auth/RegisterPage.jsx` - SSR 호환
- `src/contexts/AuthContext.jsx` - SSR 호환 스토리지

### 빌드 파일
- `esbuild-ssr.js` - React 전역 노출, JSX 설정

## 🔍 주요 Polyfills (QuickJS용)

```javascript
- MessageChannel (React 18 concurrent features)
- URL / URLSearchParams (React Router)
- TextEncoder / TextDecoder
- setTimeout / setInterval / queueMicrotask
- globalThis / global
```

## 📊 성능 비교

| 항목 | v8go | quickjs-go |
|------|------|------------|
| 빌드 시간 | 느림 (CGO) | 빠름 (순수 Go) |
| 메모리 | 높음 | 낮음 |
| 초기화 속도 | 빠름 | 보통 |
| 실행 속도 | 매우 빠름 | 빠름 |
| 의존성 | libv8 필요 | 없음 |
| 크로스 컴파일 | 어려움 | 쉬움 |

## 🚀 사용법

### 빌드 및 실행
```bash
cd /srv/ryllis
bash start.sh
```

### SSR 번들만 재빌드
```bash
cd renderer/react
npm run build:ssr
```

### 전체 재빌드
```bash
make all
```

## ✅ 테스트 결과

```bash
=== SSR 테스트 ===
/ (홈)             : ✓ SSR 성공, 데이터 주입 성공
/blog (블로그 목록)  : ✓ SSR 성공, 데이터 주입 성공
/blog/1 (블로그 상세): ✓ SSR 성공, 데이터 주입 성공
/wiki (위키 목록)    : ✓ SSR 성공, 데이터 주입 성공
/wiki/main-page (위키): ✓ SSR 성공, 데이터 주입 성공
/login (로그인)     : ✓ SSR 성공
/register (회원가입) : ✓ SSR 성공
```

## 📝 참고 자료

- [quickjs-go GitHub](https://github.com/buke/quickjs-go)
- [QuickJS 공식 사이트](https://bellard.org/quickjs/)

