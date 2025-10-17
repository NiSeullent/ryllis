# 🔧 Anemone 기술 명세서

## 목차
1. [시스템 개요](#시스템-개요)
2. [RSock 프로토콜](#rsock-프로토콜)
3. [모듈별 상세 명세](#모듈별-상세-명세)
4. [통신 시퀀스](#통신-시퀀스)
5. [성능 최적화](#성능-최적화)
6. [에러 처리](#에러-처리)

---

## 시스템 개요

### 설계 철학

Anemone은 다음 원칙을 따릅니다:

1. **모듈 독립성**: 각 모듈은 독립적으로 동작하며 다른 모듈과 소켓을 통해서만 통신
2. **확장성**: 새로운 모듈을 추가하거나 기존 모듈을 교체 가능
3. **성능**: UDP 기반 통신으로 낮은 레이턴시 보장
4. **유지보수성**: 명확한 책임 분리와 표준화된 인터페이스

### 기술 스택

- **언어**: Go 1.24.2
- **프로토콜**: UDP (커스텀 RSock 프로토콜)
- **HTTP 서버**: net/http (표준 라이브러리)
- **템플릿 엔진**: html/template (표준 라이브러리)

---

## RSock 프로토콜

### 개요

RSock (Rust-style Socket)은 UDP 기반의 커스텀 프로토콜입니다. Unix Socket과 유사한 인터페이스를 제공하지만, 네트워크 통신이 가능하고 더 높은 성능을 제공합니다.

### 패킷 구조

#### 요청 패킷
```
┌────────────────┬─────────────────┬──────────────┐
│ Route Length   │ Route String    │ Payload      │
│ (2 bytes)      │ (n bytes)       │ (m bytes)    │
└────────────────┴─────────────────┴──────────────┘
```

- **Route Length**: Big-endian uint16, 라우트 문자열의 길이
- **Route String**: UTF-8 인코딩된 라우트 경로 (예: "/sites/list")
- **Payload**: JSON 인코딩된 요청 데이터

#### 응답 패킷
```
┌────────────────┬─────────────────┬──────────────┬──────────┐
│ Status Code    │ Error Length    │ Error String │ Data     │
│ (2 bytes)      │ (2 bytes)       │ (n bytes)    │ (m bytes)│
└────────────────┴─────────────────┴──────────────┴──────────┘
```

- **Status Code**: Big-endian uint16, HTTP 스타일 상태 코드
- **Error Length**: Big-endian uint16, 에러 메시지 길이
- **Error String**: UTF-8 인코딩된 에러 메시지
- **Data**: JSON 인코딩된 응답 데이터

### 통신 흐름

```
Client                          Server
  │                               │
  ├──── Request Packet ──────────>│
  │                               │
  │                          ┌────┴────┐
  │                          │ Process │
  │                          └────┬────┘
  │                               │
  │<──── Response Packet ─────────┤
  │                               │
```

### 에러 코드

| 코드 | 설명 |
|------|------|
| 200  | 성공 |
| 400  | 잘못된 요청 |
| 404  | 라우트를 찾을 수 없음 |
| 500  | 서버 내부 오류 |
| 503  | 서비스 사용 불가 |

---

## 모듈별 상세 명세

### 1. @vendor/rsock

#### 주요 타입

```go
type RSock struct {
    Name       string
    conn       *net.UDPConn
    addr       *net.UDPAddr
    handlers   map[string]Handler
    mu         sync.RWMutex
    running    bool
    bufferSize int
}

type Handler func(req *Request) (*Response, error)
```

#### API

```go
// RSock 생성
func NewRSock(name string, port int) (*RSock, error)

// 핸들러 등록
func (rs *RSock) Register(route string, handler Handler)

// 서버 시작
func (rs *RSock) Start() error

// 요청 전송
func (rs *RSock) Send(targetAddr string, route string, payload []byte) (*Response, error)

// 종료
func (rs *RSock) Close() error
```

#### 성능 특성

- **최대 패킷 크기**: 65535 bytes (UDP 제한)
- **타임아웃**: 5초
- **동시 연결**: 무제한 (UDP 특성)
- **처리 방식**: 고루틴 기반 병렬 처리

---

### 2. @engine/

#### 책임

1. 사이트 명단 관리
2. 라우트 매칭
3. @site/ 모듈과의 통합
4. engine.rsock 운영

#### 엔드포인트

| Route | 설명 | 요청 | 응답 |
|-------|------|------|------|
| `/sites/list` | 모든 사이트 조회 | 없음 | `[{SiteInfo}]` |
| `/routes/list` | 모든 라우트 조회 | 없음 | `[{RouteInfo}]` |
| `/routes/find` | 라우트 검색 | `{method, path}` | `{route, site}` |
| `/sites/compile` | 사이트 컴파일 | `{directory}` | `{status, count}` |

#### 시작 프로세스

```
1. RSock 생성 (port 9001)
2. @site/ 컴파일러 초기화
3. 사이트 파일 컴파일
4. 검증 수행
5. sock 파일 생성 (gateway에 전달)
6. 서버 시작
```

#### 데이터 구조

```go
type SiteInfo struct {
    Name        string            `json:"name"`
    Description string            `json:"description"`
    Routes      []RouteInfo       `json:"routes"`
    Config      map[string]string `json:"config"`
}

type RouteInfo struct {
    Method     string   `json:"method"`
    Path       string   `json:"path"`
    Handler    string   `json:"handler"`
    Template   string   `json:"template"`
    Middleware []string `json:"middleware"`
}
```

---

### 3. @site/

#### 책임

1. .ruststx 파일 파싱
2. 라우트 정보 추출
3. 사이트 레지스트리 관리
4. 컴파일 및 검증

#### .ruststx 문법

```ruststx
@site {
  key: "value"
  key: "value"
}

@route METHOD /path {
  key: "value"
  key: "value"
}
```

#### 파싱 알고리즘

```
1. 파일 읽기
2. 토큰화 (줄 단위)
3. 섹션 인식 (@site, @route)
4. 속성 파싱 (key: value)
5. 구조체 생성
6. 검증
```

#### 검증 규칙

- 중복 라우트 금지
- 필수 필드 확인 (name, handler, template)
- 경로 형식 검증

---

### 4. @renderer/

#### 책임

1. HTML 템플릿 렌더링
2. Backend Processed Rendering (BPR)
3. 템플릿 캐싱
4. renderer.rsock 운영

#### 엔드포인트

| Route | 설명 | 요청 | 응답 |
|-------|------|------|------|
| `/render` | 페이지 렌더링 | `{template, data, backend}` | HTML |
| `/template/load` | 템플릿 로드 | `{name, path}` | `{status}` |
| `/health` | 헬스체크 | 없음 | `{status, templates}` |

#### Backend Processed Rendering 흐름

```
1. 렌더링 요청 수신
2. backend: true 확인
3. engine.rsock으로 데이터 요청
4. 백엔드 데이터 수신
5. 템플릿 데이터와 병합
6. 렌더링 수행
7. HTML 반환
```

#### 템플릿 캐싱

- **전략**: 메모리 캐싱
- **갱신**: Hot reload 지원 예정
- **크기 제한**: 무제한 (메모리 허용 범위)

---

### 5. @gateway/

#### 책임

1. HTTP 요청 수신 (8080 포트)
2. 소켓 라우팅
3. 응답 검증
4. 로깅 및 모니터링

#### 요청 처리 플로우

```
1. HTTP 요청 수신
2. engine.rsock로 라우트 조회
   ├─ 성공 → 3단계
   └─ 실패 → 404 응답
3. renderer.rsock로 렌더링 요청
   ├─ 성공 → 4단계
   └─ 실패 → 500 응답
4. 응답 검증
   ├─ 유효 → 5단계
   └─ 무효 → 로깅 + 500 응답
5. 클라이언트에게 HTML 전송
```

#### 소켓 레지스트리

```go
type SockInfo struct {
    Name    string `json:"name"`    // "engine", "renderer"
    Address string `json:"address"` // "127.0.0.1:9001"
    Type    string `json:"type"`    // "rsock"
}
```

#### 로깅

모든 요청에 대해 다음 정보를 로깅:
- 타임스탬프
- 클라이언트 IP
- HTTP 메서드 및 경로
- 상태 코드
- 처리 시간

---

## 통신 시퀀스

### 전체 요청 흐름

```
Client          Gateway         Engine          Site            Renderer
  │               │               │               │               │
  ├─ GET /home ──>│               │               │               │
  │               │               │               │               │
  │               ├─ find route ─>│               │               │
  │               │               │               │               │
  │               │               ├─ search ─────>│               │
  │               │               │               │               │
  │               │               │<── route info ┤               │
  │               │               │               │               │
  │               │<─ route found ┤               │               │
  │               │               │               │               │
  │               ├─ render ─────────────────────────────────────>│
  │               │               │               │               │
  │               │               │<─── fetch data ───────────────┤
  │               │               │               │               │
  │               │               ├─ get data ───>│               │
  │               │               │               │               │
  │               │               │<── data ──────┤               │
  │               │               │               │               │
  │               │               ├──── data ────────────────────>│
  │               │               │               │               │
  │               │<───────────── HTML ───────────────────────────┤
  │               │               │               │               │
  │<─── HTML ─────┤               │               │               │
  │               │               │               │               │
```

### 시작 시퀀스

```
1. Engine 시작
   ├─ RSock 생성 (9001)
   ├─ Site 컴파일
   ├─ sock/engine.rsock 파일 생성
   └─ 서버 시작

2. Renderer 시작
   ├─ RSock 생성 (9002)
   ├─ 템플릿 로드
   ├─ sock/renderer.rsock 파일 생성
   └─ 서버 시작

3. Gateway 시작
   ├─ sock 디렉토리 스캔
   ├─ engine.rsock, renderer.rsock 로드
   ├─ HTTP 서버 시작 (8080)
   └─ 준비 완료
```

---

## 성능 최적화

### 1. UDP 소켓 최적화

```go
// 버퍼 크기 최적화
conn.SetReadBuffer(65535)
conn.SetWriteBuffer(65535)

// 타임아웃 설정
conn.SetReadDeadline(time.Now().Add(5 * time.Second))
```

### 2. 고루틴 풀

```go
// 요청별 고루틴 생성 (현재)
go rs.handleRequest(packet, remoteAddr)

// TODO: 고루틴 풀 도입
pool := workerpool.New(numWorkers)
pool.Submit(func() { rs.handleRequest(packet, remoteAddr) })
```

### 3. 템플릿 캐싱

```go
// 메모리 캐시
templateCache map[string]*template.Template

// 조회 시 캐시 우선
if tmpl, exists := cache[name]; exists {
    return tmpl
}
```

### 4. 연결 재사용

```go
// UDP 연결 재사용
var conn *net.UDPConn // 전역 또는 구조체 필드

// 매번 새로 생성하지 않음
```

### 예상 성능 지표

| 지표 | 값 |
|------|-----|
| 평균 응답 시간 | < 10ms |
| 최대 처리량 | 10,000 req/s |
| 메모리 사용량 | < 100MB (기본) |
| CPU 사용량 | < 50% (단일 코어) |

---

## 에러 처리

### 에러 분류

1. **네트워크 에러**: 소켓 통신 실패
2. **파싱 에러**: .ruststx 파일 파싱 실패
3. **렌더링 에러**: 템플릿 렌더링 실패
4. **비즈니스 로직 에러**: 라우트 미발견 등

### 에러 처리 전략

```go
// 1. 에러 래핑
if err != nil {
    return fmt.Errorf("failed to parse: %w", err)
}

// 2. 로깅
log.Printf("Error: %v", err)

// 3. 클라이언트에게 안전한 메시지 반환
return &Response{
    StatusCode: 500,
    Error:      "internal server error",
}
```

### 재시도 로직

```go
func sendWithRetry(addr, route string, payload []byte, maxRetries int) (*Response, error) {
    var resp *Response
    var err error
    
    for i := 0; i < maxRetries; i++ {
        resp, err = sock.Send(addr, route, payload)
        if err == nil {
            return resp, nil
        }
        time.Sleep(time.Millisecond * 100 * time.Duration(i+1))
    }
    
    return nil, fmt.Errorf("max retries exceeded: %w", err)
}
```

---

## 보안 고려사항

### 1. 네트워크 격리

현재는 127.0.0.1 (로컬호스트)만 허용:

```go
addr := &net.UDPAddr{
    IP:   net.ParseIP("127.0.0.1"),
    Port: port,
}
```

### 2. 입력 검증

모든 외부 입력에 대해 검증 수행:

```go
if err := json.Unmarshal(req.Payload, &params); err != nil {
    return &Response{StatusCode: 400, Error: "invalid payload"}, nil
}
```

### 3. 리소스 제한

- 최대 패킷 크기: 65535 bytes
- 타임아웃: 5초
- 동시 연결 제한: OS 레벨

### 4. 향후 계획

- [ ] TLS/DTLS 암호화
- [ ] 인증 토큰
- [ ] Rate limiting
- [ ] IP 화이트리스트

---

## 확장성

### 수평 확장

```
         Load Balancer
              │
    ┌─────────┼─────────┐
    │         │         │
Gateway1  Gateway2  Gateway3
    │         │         │
    └─────────┼─────────┘
              │
         Engine Cluster
```

### 모듈 추가

새로운 모듈 추가 방법:

1. RSock 생성
2. 핸들러 등록
3. sock 파일 생성
4. gateway에 라우팅 규칙 추가

---

## 모니터링 및 디버깅

### 로그 수준

```go
const (
    DEBUG = 0
    INFO  = 1
    WARN  = 2
    ERROR = 3
)
```

### 메트릭

수집해야 할 메트릭:
- 요청 수 (분당)
- 평균 응답 시간
- 에러율
- 활성 연결 수
- 메모리 사용량

### 디버그 엔드포인트

```
GET /debug/pprof/
GET /debug/vars
GET /debug/health
```

---

## 결론

Anemone은 모듈형 아키텍처와 커스텀 UDP 소켓 프로토콜을 통해 높은 성능과 확장성을 제공하는 웹 프레임워크입니다.

주요 특징:
- ✅ 모듈 독립성
- ✅ 낮은 레이턴시 (UDP)
- ✅ Backend Processed Rendering
- ✅ 확장 가능한 구조
- ✅ 명확한 책임 분리

향후 발전 방향:
- 분산 환경 지원
- 암호화 및 인증
- 성능 모니터링
- Hot reload

---

**문서 버전**: 1.0.0  
**최종 수정**: 2025-10-11

