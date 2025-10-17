# Anemone Framework - 빠른 시작

## 설치 및 빌드

```bash
# 프로젝트 클론
git clone <repository-url>
cd anemone

# 전체 빌드
make build
```

## 5분 안에 API 만들기

### 1️⃣ 모델 정의

`engine/models/product.go` 생성:

```go
package models

import "time"

// Product represents a product
// @model
type Product struct {
	ID          int       `json:"id" db:"id"`
	Name        string    `json:"name" db:"name" required:"true"`
	Price       float64   `json:"price" db:"price" required:"true"`
	Description string    `json:"description" db:"description"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
}
```

### 2️⃣ 핸들러 작성

`engine/handler/product.go` 생성:

```go
package handler

import (
	"encoding/json"
	"engine/models"
)

type ProductHandler struct{}

// List handles GET /api/products
// @api
// @method GET
// @path /api/products
// @summary Get all products
// @description Returns a list of all products
// @tags products
// @success 200 {array} models.Product "List of products"
func (h *ProductHandler) List(req *models.Request) (*models.Response, error) {
	// 간단한 예제 데이터
	products := []models.Product{
		{ID: 1, Name: "Product 1", Price: 10.99},
		{ID: 2, Name: "Product 2", Price: 20.99},
	}
	
	data, _ := json.Marshal(products)
	return &models.Response{StatusCode: 200, Data: data}, nil
}
```

### 3️⃣ 라우트 설정

`site/sites/shop.ruststx` 생성:

```ruststx
@site {
  name: "Shop API"
  description: "Product catalog API"
}

@route GET /api/products {
  handler: "ProductListHandler"
}

@route GET / {
  html: {
    <!DOCTYPE html>
    <html>
    <head>
      <title>Shop</title>
    </head>
    <body>
      <h1>Welcome to Shop</h1>
      <p>Visit <a href="/api/products">/api/products</a> for API</p>
    </body>
    </html>
  }
}
```

### 4️⃣ 타입 생성

```bash
# TypeScript 타입 자동 생성
make typebuild
```

생성된 파일:
- `renderer/react/types/index.ts` - TypeScript 타입
- `renderer/react/types/api-client.ts` - API 클라이언트
- `engine/docs/openapi.json` - OpenAPI 문서

### 5️⃣ 프론트엔드에서 사용

```typescript
import { APIClient } from './types/api-client';
import type { Product } from './types';

const api = new APIClient();

// 타입 안전한 API 호출
const products: Product[] = await api.list();
console.log(products);
```

## 명령어 치트시트

```bash
# 빌드
make build              # 전체 빌드
make build-cli          # CLI만 빌드

# 실행
make run                # 모든 서비스 시작
make dev                # 개발 모드 (빌드 + 실행 + 로그)
make stop               # 모든 서비스 정지

# 프레임워크 도구
make typebuild          # 타입 생성 (Go → TypeScript)
make docs               # OpenAPI 문서 생성
make validate           # 라우트 검증

# 유지보수
make clean              # 빌드 파일 삭제
make test               # 테스트 실행
```

## 정적 페이지 만들기

`.ruststx` 파일에서 핸들러 없이 바로 응답:

### HTML 페이지

```ruststx
@route GET /about {
  html: {
    <!DOCTYPE html>
    <html>
    <head>
      <title>About</title>
    </head>
    <body>
      <h1>About Us</h1>
      <p>Welcome to our site!</p>
    </body>
    </html>
  }
}
```

### 텍스트 응답

```ruststx
@route GET /status {
  text: {
    Status: OK
    Server: Anemone Framework
    Version: 1.0.0
  }
}
```

## API 문서 확인

1. 타입빌드 실행:
```bash
make typebuild
```

2. OpenAPI 문서 확인:
```bash
cat engine/docs/openapi.json
```

3. Swagger UI에서 보기:
```bash
# Swagger UI 실행 (Docker 필요)
docker run -p 8081:8080 \
  -e SWAGGER_JSON=/docs/openapi.json \
  -v $(pwd)/engine/docs:/docs \
  swaggerapi/swagger-ui
```

브라우저에서 `http://localhost:8081` 접속

## 문제 해결

### 빌드 실패 시

```bash
# 모듈 정리
cd engine && go mod tidy
cd ../bin && go mod tidy

# 재빌드
make clean
make build
```

### 검증 실패 시

```bash
# 라우트 검증
make validate

# 에러 메시지 확인 후 .ruststx 파일 수정
```

### 타입 생성 실패 시

```bash
# 모델에 @model 태그 추가 확인
# 핸들러에 @api 태그 확인

# 로그 확인
./bin/anemone-cli typebuild
```

## 다음 단계

- 📖 [전체 문서](FRAMEWORK.md) 읽기
- 🎯 [예제 코드](site/sites/) 살펴보기
- 🛠️ [핸들러 가이드](engine/handler/) 확인
- 📝 [모델 정의](engine/models/) 참고

## 예제 프로젝트

`site/sites/example.ruststx`에서 더 많은 예제를 확인할 수 있습니다:

```bash
# 예제 검증
make validate

# 예제 파일 보기
cat site/sites/example.ruststx
```

## 도움말

```bash
# CLI 도움말
./bin/anemone-cli help

# Makefile 도움말
make help
```

---

**Happy Coding! 🚀**

