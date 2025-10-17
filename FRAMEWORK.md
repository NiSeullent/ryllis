# Anemone Framework

Anemone은 Go 기반의 RestAPI 프레임워크로, 자동 문서화, 타입 안전성, 그리고 직관적인 라우팅을 제공합니다.

## 🚀 주요 기능

### 1. **RestAPI 구조**
- 깔끔한 핸들러 기반 아키텍처
- `handler/`, `lib/`, `middleware/`, `utils/`, `models/` 구조
- 모듈화된 코드 구성

### 2. **자동 문서화**
- 핸들러 주석에서 자동으로 OpenAPI 3.0 문서 생성
- Swagger UI 지원
- `@api`, `@method`, `@path` 등의 태그 사용

### 3. **타입빌드 시스템**
- Go 모델을 TypeScript 타입으로 자동 변환
- API 클라이언트 자동 생성
- 프론트엔드-백엔드 타입 동기화

### 4. **.ruststx 라우터**
- 선언적 라우팅 DSL
- 정적 텍스트/HTML 응답 지원
- 동적 경로 파라미터 지원

## 📁 프로젝트 구조

```
anemone/
├── engine/
│   ├── handler/          # API 핸들러
│   │   ├── blog.go
│   │   └── wiki.go
│   ├── lib/              # 라이브러리 (파서, OpenAPI 생성기)
│   │   ├── parser.go
│   │   ├── registry.go
│   │   └── openapi.go
│   ├── middleware/       # 미들웨어
│   ├── models/           # 데이터 모델
│   │   ├── api.go
│   │   └── route.go
│   ├── utils/            # 유틸리티 (타입 생성기, CLI)
│   │   ├── typegen.go
│   │   └── cli.go
│   ├── docs/             # OpenAPI 문서 (자동 생성)
│   │   └── openapi.json
│   ├── main.go
│   ├── database.go
│   └── go.mod
├── renderer/
│   └── react/
│       ├── src/
│       └── types/        # 자동 생성된 TypeScript 타입
│           ├── index.ts
│           └── api-client.ts
├── site/
│   └── sites/
│       ├── main.ruststx
│       └── example.ruststx
├── bin/
│   ├── anemone-cli       # CLI 도구
│   ├── anemone-engine
│   ├── anemone-renderer
│   └── anemone-gateway
└── Makefile
```

## 🛠️ CLI 도구

### 빌드 및 실행

```bash
# 전체 빌드
make build

# 개발 모드 (빌드 + 실행 + 로그)
make dev

# 전체 개발 빌드 (빌드 + 타입빌드)
make dev-full
```

### 타입빌드

```bash
# Go → TypeScript 타입 변환 + OpenAPI 문서 생성
make typebuild

# 또는 직접 실행
./bin/anemone-cli typebuild
```

### OpenAPI 문서 생성

```bash
# OpenAPI 문서만 생성
make docs

# 또는
./bin/anemone-cli docs
```

생성된 문서 위치: `engine/docs/openapi.json`

### 라우트 검증

```bash
# .ruststx 파일 검증
make validate

# 또는
./bin/anemone-cli validate
```

## 📝 핸들러 작성법

### 기본 핸들러

```go
package handler

import (
	"encoding/json"
	"engine/models"
)

// List handles GET /api/blog/list
// @api
// @method GET
// @path /api/blog/list
// @summary Get list of blog posts
// @description Returns a paginated list of blog posts
// @tags blog
// @param limit query int false "Number of posts to return (default: 10)"
// @param offset query int false "Number of posts to skip (default: 0)"
// @success 200 {array} models.BlogPost "List of blog posts"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *BlogHandler) List(req *models.Request) (*models.Response, error) {
	var params models.ListRequest
	if err := json.Unmarshal(req.Payload, &params); err != nil {
		params.Limit = 10
		params.Offset = 0
	}

	posts, err := h.db.GetAllPosts(params.Limit, params.Offset)
	if err != nil {
		return &models.Response{
			StatusCode: 500, 
			Error: "database error",
		}, nil
	}

	data, _ := json.Marshal(posts)
	return &models.Response{StatusCode: 200, Data: data}, nil
}
```

### 문서화 태그

- `@api` - API 엔드포인트 시작
- `@method` - HTTP 메서드 (GET, POST, PUT, DELETE)
- `@path` - 경로
- `@summary` - 간단한 설명
- `@description` - 상세 설명
- `@tags` - 태그 (그룹화)
- `@param` - 파라미터 (형식: `name in type required "description"`)
- `@success` - 성공 응답 (형식: `statusCode {type} model "description"`)
- `@failure` - 실패 응답

## 🗺️ .ruststx 라우터

### 기본 구조

```ruststx
@site {
  name: "My API"
  description: "API description"
}

@route GET /api/endpoint {
  handler: "MyHandler"
}

@route POST /api/create {
  handler: "CreateHandler"
  middleware: "AuthMiddleware, LogMiddleware"
}
```

### 정적 콘텐츠

#### HTML 응답

```ruststx
@route GET / {
  html: {
    <!DOCTYPE html>
    <html>
    <head>
      <title>Welcome</title>
    </head>
    <body>
      <h1>Welcome to Anemone</h1>
    </body>
    </html>
  }
}
```

#### 텍스트 응답

```ruststx
@route GET /hello {
  text: {
    Hello, World!
    This is a plain text response.
  }
}
```

### 동적 라우팅

```ruststx
@route GET /blog/:id {
  handler: "BlogDetailHandler"
}

@route GET /wiki/:slug {
  handler: "WikiDetailHandler"
}
```

### 기본 라우트 (404)

```ruststx
@route GET default {
  handler: "NotFoundHandler"
}
```

## 🎨 모델 정의

### Go 모델

```go
package models

import "time"

// BlogPost represents a blog post
// @model
type BlogPost struct {
	ID        int       `json:"id" db:"id"`
	Title     string    `json:"title" db:"title" required:"true"`
	Content   string    `json:"content" db:"content" required:"true"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}
```

### 자동 생성된 TypeScript 타입

```typescript
// Auto-generated from Go models
export interface BlogPost {
  id?: number;
  title: string;
  content: string;
  created_at?: string;
}
```

### 자동 생성된 API 클라이언트

```typescript
import type * as Types from './types';

export class APIClient {
  async list(params?: any): Promise<Types.BlogPost[]> {
    const url = `/api/blog/list`;
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    return response.json();
  }
}
```

## 🔧 환경 변수

```bash
# 데이터베이스 연결
DATABASE_URL=postgres://user:pass@host:port/dbname

# Anemone 디렉토리
ANEMONE_ENGINE_DIR=./engine
ANEMONE_RENDERER_DIR=./renderer
ANEMONE_SITE_DIR=./site/sites
```

## 🚦 워크플로우

### 1. 모델 정의
```go
// engine/models/post.go
type Post struct { ... }
```

### 2. 핸들러 작성
```go
// engine/handler/post.go
// @api 태그와 함께 핸들러 구현
```

### 3. 라우터 설정
```ruststx
// site/sites/main.ruststx
@route GET /api/posts {
  handler: "PostListHandler"
}
```

### 4. 타입빌드
```bash
make typebuild
```

### 5. 프론트엔드에서 사용
```typescript
import { APIClient } from './types/api-client';
const api = new APIClient();
const posts = await api.list();
```

## 📚 예제

전체 예제는 다음 파일들을 참고하세요:

- `engine/handler/blog.go` - 블로그 핸들러
- `engine/handler/wiki.go` - 위키 핸들러
- `site/sites/main.ruststx` - 메인 라우터
- `site/sites/example.ruststx` - 예제 라우터

## 🎯 Best Practices

1. **핸들러는 작고 명확하게** - 각 핸들러는 하나의 책임만
2. **문서화 주석 작성** - `@api` 태그로 자동 문서화
3. **타입 태그 사용** - `@model`로 모델 표시
4. **정기적인 타입빌드** - 코드 변경 시 `make typebuild` 실행
5. **라우트 검증** - 배포 전 `make validate` 실행

## 🤝 기여

Anemone Framework는 오픈 소스 프로젝트입니다. 기여를 환영합니다!

## 📄 라이선스

MIT License

