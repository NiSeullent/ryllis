# 🌸 Anemone

모듈형 마이크로서비스 아키텍처와 커스텀 UDP 소켓 통신을 결합한 웹 애플리케이션 프레임워크

## 📚 시스템 아키텍처

```
┌─────────────────────────────────────────────────────────────┐
│                         Client                              │
│                           ↓                                 │
│                    HTTP :8080                               │
│                           ↓                                 │
│                    @gateway/                                │
│                     (라우팅)                                │
│                     ↙     ↘                                │
│          engine.rsock   renderer.rsock                      │
│               ↓              ↓                              │
│          @engine/        @renderer/                         │
│          (코어)          (렌더링)                           │
│             ↓                                               │
│          @site/                                             │
│       (사이트 선언)                                         │
│                                                             │
│          @vendor/ (공통 모듈)                               │
│          - rsock (UDP 소켓)                                 │
│          - http (HTTP 클라이언트)                           │
│          - db (데이터베이스)                                │
└─────────────────────────────────────────────────────────────┘
```

## 🎯 핵심 모듈

### 1. @engine/ - 코어 엔진
- **역할**: 사이트의 핵심 기능 담당
- **소켓**: `engine.rsock` (UDP 기반, 포트 9001)
- **기능**:
  - 사이트 명단 관리
  - 라우트 조회 및 매칭
  - @site/ 모듈과 연동하여 컴파일

### 2. @gateway/ - 게이트웨이
- **역할**: HTTP 요청 수신 및 소켓 라우팅
- **포트**: 8080
- **기능**:
  - HTTP 서버 운영
  - engine.rsock 및 renderer.rsock 라우팅
  - 응답 검증 및 로깅

### 3. @renderer/ - React 렌더링 엔진
- **역할**: React 19 + Vite 기반 프론트엔드 렌더링
- **소켓**: `renderer.rsock` (UDP 기반, 포트 9002)
- **기술 스택**: React 19 + Vite
- **기능**:
  - React 컴포넌트 렌더링
  - Vite 빌드 자동화
  - 정적 파일 서빙 (CSS, JS, assets)
  - Backend Processed Rendering (BPR) 지원
  - 템플릿 캐싱

### 4. @site/ - 사이트 선언
- **역할**: 사이트 구조 정의
- **형식**: `.ruststx` 확장자 스크립트
- **기능**:
  - 라우트 파싱
  - 사이트 명단 생성
  - 컴파일 및 검증

### 5. @vendor/ - 공통 모듈
- **역할**: 재사용 가능한 유틸리티 제공
- **포함**:
  - `rsock`: UDP 기반 커스텀 소켓 프로토콜
  - `http`: HTTP 클라이언트
  - `db`: 데이터베이스 연결 관리

## 🚀 빠른 시작

### Makefile 사용 (권장)

```bash
# 전체 빌드 (React + Go)
make build

# 개발 모드 (빌드 + 로그와 함께 실행)
make dev

# 서비스 시작
make run-with-logs

# 서비스 정지
make stop

# 빌드 파일 삭제
make clean
```

### 수동 빌드 및 실행

#### 1. 모듈 빌드

```bash
# React 프로젝트 빌드
cd renderer/react
npm install
npm run build

# Go 바이너리 빌드
cd ../..
cd engine && go mod tidy && go build -o ../bin/anemone-engine
cd ../renderer && go mod tidy && go build -o ../bin/anemone-renderer
cd ../gateway && go mod tidy && go build -o ../bin/anemone-gateway
```

#### 2. 실행 순서

```bash
# 1. Engine 시작 (백그라운드)
./bin/anemone-engine > logs/engine.log 2>&1 &

# 2. Renderer 시작 (백그라운드)
./bin/anemone-renderer > logs/renderer.log 2>&1 &

# 3. Gateway 시작
./bin/anemone-gateway
```

### 3. 접속

브라우저에서 `http://localhost:8080` 접속

## 📖 .ruststx 파일 형식

```ruststx
@site {
  name: "MyApp"
  description: "My Application"
}

@route GET / {
  handler: "HomeHandler"
  template: "index.html"
}

@route GET /home {
  handler: "HomeHandler"
  template: "home.html"
  middleware: "auth,logging"
}

@route GET default {
  handler: "DefaultHandler"
  template: "index.html"
}
```

### Default 라우트

- `@route GET default`는 명시되지 않은 모든 경로에서 렌더링할 페이지를 지정합니다
- 정확한 경로 매칭이 실패한 경우에만 default 라우트가 사용됩니다
- SPA(Single Page Application) 라우팅에 유용합니다

## 🔌 RSock 프로토콜

### 패킷 구조
```
[2 bytes: route length][n bytes: route][payload]
```

### 응답 구조
```
[2 bytes: status code][2 bytes: error length][error string][data]
```

### 예제 통신

```go
// 클라이언트 (gateway)
resp, err := sock.Send("127.0.0.1:9001", "/sites/list", nil)

// 서버 (engine)
sock.Register("/sites/list", func(req *Request) (*Response, error) {
    sites := getAllSites()
    data, _ := json.Marshal(sites)
    return &Response{StatusCode: 200, Data: data}, nil
})
```

## 🌊 요청 흐름

1. **클라이언트 요청**
   - `GET http://localhost:8080/home`

2. **Gateway 수신**
   - HTTP 요청 수신
   - engine.rsock로 라우트 조회 요청

3. **Engine 처리**
   - @site/ 모듈에서 라우트 검색
   - 라우트 정보 반환

4. **Renderer 렌더링**
   - gateway가 renderer.rsock로 렌더링 요청
   - Backend Processed Rendering 수행
   - HTML 생성

5. **응답 반환**
   - gateway가 HTML 검증
   - 클라이언트에게 최종 응답 전송

## 🎨 Backend Processed Rendering (BPR)

렌더러가 템플릿을 렌더링하기 전에 engine으로부터 동적 데이터를 가져와 주입:

```go
// renderer에서
if params.Backend {
    backendData, err := fetchBackendData(params.Data)
    // 백엔드 데이터를 템플릿에 병합
}
```

## 🛠️ 환경 변수

```bash
# Site 파일 경로
export ANEMONE_SITE_PATH="/path/to/sites"

# Template 경로
export ANEMONE_TEMPLATES_PATH="/path/to/templates"
```

## 📊 모니터링

### Health Check
```bash
# Gateway
curl http://localhost:8080/health

# Renderer (RSock)
# RSock 클라이언트를 통해 /health 요청
```

### 로그
모든 모듈은 표준 출력으로 로그를 출력합니다:
- 요청 처리 로그
- 에러 로그
- 소켓 연결 상태

## 🔒 보안 고려사항

1. **소켓 통신**: 현재는 로컬호스트만 지원 (127.0.0.1)
2. **인증**: 미들웨어를 통한 인증 지원 예정
3. **암호화**: UDP 소켓 암호화 추가 예정

## 🚧 향후 계획

- [ ] RSock 암호화 및 인증
- [ ] 분산 환경 지원
- [ ] 성능 모니터링 대시보드
- [ ] Hot reload 기능
- [ ] WebSocket 지원
- [ ] gRPC 통합

## 📄 라이선스

MIT License

## 👥 기여

이슈 및 Pull Request를 환영합니다!

---

**Anemone** - 모듈형, 확장 가능한 웹 프레임워크 🌸

