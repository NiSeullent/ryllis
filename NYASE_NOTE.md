# 🌸 Nyase Note 설치 및 실행 가이드

## 빠른 시작

### 1단계: 데이터베이스 초기화

```bash
# PostgreSQL이 설치되어 있어야 합니다
sudo -u postgres createdb blogs
sudo -u postgres psql blogs < /srv/anemone/db_schema.sql
```

### 2단계: Go 의존성 설치

```bash
cd /srv/anemone/engine
go mod download
```

### 3단계: React 앱 빌드

```bash
cd /srv/anemone/renderer/react
npm install
npm run build
```

### 4단계: 서버 실행

```bash
# 터미널 1: Engine
cd /srv/anemone/engine
DATABASE_URL="host=localhost port=5432 user=postgres password=postgres dbname=blogs sslmode=disable" go run main.go database.go

# 터미널 2: Renderer
cd /srv/anemone/renderer
go run main.go

# 터미널 3: Gateway
cd /srv/anemone/gateway
go run main.go
```

### 5단계: 접속

브라우저에서 http://localhost:8080 접속!

## 상세 설명

### 데이터베이스 스키마

`db_schema.sql` 파일에는 다음 테이블이 포함되어 있습니다:

1. **blog_posts**: 블로그 포스트
   - id, title, content, author, category, tags
   - created_at, updated_at, view_count, is_published

2. **wiki_pages**: 위키 페이지
   - id, title, slug, content, editor, version
   - parent_id, created_at, updated_at, view_count
   - is_protected, tags

3. **wiki_history**: 위키 히스토리
   - id, wiki_id, version, content, editor
   - comment, created_at

### 라우트 구조 (main.ruststx)

```ruststx
@site {
  name: "Nyase Note"
  description: "Blog + Wiki Platform"
}

# 페이지 라우트
@route GET / { handler: "HomeHandler" template: "index.html" }
@route GET /blog { handler: "BlogListHandler" template: "index.html" }
@route GET /blog/:id { handler: "BlogDetailHandler" template: "index.html" }
@route GET /wiki { handler: "WikiListHandler" template: "index.html" }
@route GET /wiki/:slug { handler: "WikiDetailHandler" template: "index.html" }
@route GET /search { handler: "SearchHandler" template: "index.html" }

# API 라우트
@route POST /api/blog { handler: "CreateBlogHandler" }
@route PUT /api/blog/:id { handler: "UpdateBlogHandler" }
@route DELETE /api/blog/:id { handler: "DeleteBlogHandler" }
@route POST /api/wiki { handler: "CreateWikiHandler" }
@route PUT /api/wiki/:slug { handler: "UpdateWikiHandler" }
@route GET /api/wiki/:slug/history { handler: "WikiHistoryHandler" }
```

### Engine 핸들러

Engine은 PostgreSQL 데이터베이스와 통신하며 다음 API를 제공합니다:

- `/api/blog/list` - 블로그 목록 (limit, offset)
- `/api/blog/get` - 블로그 조회 (id)
- `/api/blog/create` - 블로그 생성
- `/api/blog/update` - 블로그 수정
- `/api/blog/delete` - 블로그 삭제
- `/api/blog/search` - 블로그 검색 (keyword)
- `/api/wiki/list` - 위키 목록
- `/api/wiki/get` - 위키 조회 (slug)
- `/api/wiki/create` - 위키 생성
- `/api/wiki/update` - 위키 수정
- `/api/wiki/history` - 위키 히스토리 (wiki_id, limit)
- `/api/wiki/search` - 위키 검색 (keyword)

### React 컴포넌트 구조

```
src/
├── App.jsx                 # 메인 앱 (라우터)
├── App.css                # 전역 스타일
├── index.css              # 기본 스타일
└── pages/
    ├── HomePage.jsx       # 홈페이지
    ├── BlogList.jsx       # 블로그 목록
    ├── BlogDetail.jsx     # 블로그 상세
    ├── BlogEditor.jsx     # 블로그 편집기
    ├── WikiList.jsx       # 위키 목록
    ├── WikiDetail.jsx     # 위키 상세
    ├── WikiEditor.jsx     # 위키 편집기
    └── SearchPage.jsx     # 검색 페이지
```

## 개발 팁

### 1. 개발 모드 (Hot Reload)

```bash
cd /srv/anemone/renderer/react
npm run dev
# http://localhost:5173 에서 개발
```

### 2. 데이터베이스 디버깅

```bash
# PostgreSQL 콘솔 접속
sudo -u postgres psql blogs

# 테이블 확인
\dt

# 블로그 포스트 조회
SELECT * FROM blog_posts;

# 위키 페이지 조회
SELECT * FROM wiki_pages;
```

### 3. 로그 확인

각 모듈은 표준 출력으로 로그를 출력합니다:

```bash
# Engine 로그
cd /srv/anemone/engine
go run main.go database.go 2>&1 | tee engine.log

# Renderer 로그
cd /srv/anemone/renderer
go run main.go 2>&1 | tee renderer.log

# Gateway 로그
cd /srv/anemone/gateway
go run main.go 2>&1 | tee gateway.log
```

## 프로덕션 배포

### 1. 빌드

```bash
# React 앱 프로덕션 빌드
cd /srv/anemone/renderer/react
npm run build

# Go 바이너리 빌드
cd /srv/anemone/engine
go build -o engine main.go database.go

cd /srv/anemone/renderer
go build -o renderer main.go

cd /srv/anemone/gateway
go build -o gateway main.go
```

### 2. systemd 서비스 (선택사항)

```ini
# /etc/systemd/system/anemone-engine.service
[Unit]
Description=Anemone Engine
After=postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/srv/anemone
Environment="DATABASE_URL=host=localhost port=5432 user=postgres password=YOUR_PASSWORD dbname=blogs sslmode=disable"
ExecStart=/srv/anemone/engine/engine
Restart=always

[Install]
WantedBy=multi-user.target
```

비슷하게 renderer와 gateway 서비스도 만들어주세요.

```bash
sudo systemctl enable anemone-engine
sudo systemctl enable anemone-renderer
sudo systemctl enable anemone-gateway

sudo systemctl start anemone-engine
sudo systemctl start anemone-renderer
sudo systemctl start anemone-gateway
```

### 3. Nginx 리버스 프록시 (선택사항)

```nginx
server {
    listen 80;
    server_name nyase-note.example.com;

    location / {
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 보안 고려사항

1. **데이터베이스 비밀번호**: 환경 변수나 별도 설정 파일 사용
2. **CORS 설정**: Gateway에서 적절한 CORS 헤더 설정
3. **입력 검증**: XSS, SQL 인젝션 방어
4. **인증/권한**: 현재는 미구현, 추후 추가 필요
5. **HTTPS**: 프로덕션에서는 반드시 HTTPS 사용

## 다음 단계

- [ ] 사용자 인증 시스템
- [ ] 댓글 기능
- [ ] 파일 업로드
- [ ] 다크 모드
- [ ] 이메일 알림
- [ ] RSS 피드
- [ ] 소셜 공유
- [ ] 통계/분석

## 문의

문제가 발생하면 GitHub Issues에 등록해주세요.

---

**제작일**: 2025-10-11  
**버전**: 1.0.0  
**License**: MIT

