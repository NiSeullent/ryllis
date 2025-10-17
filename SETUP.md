# 🌸 Nyase Note - 설치 및 실행 가이드

## 📋 사전 요구사항

- Go 1.24+
- Node.js 18+
- PostgreSQL 13+

## 🚀 빠른 시작

### 1단계: PostgreSQL 설정

```bash
# PostgreSQL 설치 (Ubuntu/Debian)
sudo apt-get update
sudo apt-get install postgresql postgresql-contrib

# PostgreSQL 서비스 시작
sudo systemctl start postgresql
sudo systemctl enable postgresql

# 데이터베이스 생성
sudo -u postgres createdb blogs

# 스키마 초기화
sudo -u postgres psql blogs < /srv/anemone/db_schema.sql
```

**비밀번호 설정 (선택사항):**

```bash
sudo -u postgres psql
postgres=# ALTER USER postgres PASSWORD 'your_password';
postgres=# \q
```

### 2단계: Go 의존성 설치

```bash
cd /srv/anemone/engine
go mod download
go get github.com/lib/pq
```

### 3단계: React 앱 빌드

```bash
cd /srv/anemone/renderer/react
npm install
npm run build
```

### 4단계: 환경 변수 설정 (선택사항)

```bash
# ~/.bashrc 또는 ~/.zshrc에 추가
export DATABASE_URL="host=localhost port=5432 user=postgres password=postgres dbname=blogs sslmode=disable"
```

비밀번호를 설정했다면:
```bash
export DATABASE_URL="host=localhost port=5432 user=postgres password=your_password dbname=blogs sslmode=disable"
```

### 5단계: 서버 실행

**터미널 1 - Engine:**
```bash
cd /srv/anemone/engine
go run main.go database.go
```

**터미널 2 - Renderer:**
```bash
cd /srv/anemone/renderer
go run main.go
```

**터미널 3 - Gateway:**
```bash
cd /srv/anemone/gateway
go run main.go
```

### 6단계: 브라우저에서 접속

```
http://localhost:8080
```

## 🔧 문제 해결

### PostgreSQL 연결 실패

**증상:**
```
failed to connect to database: connection refused
```

**해결방법:**

1. PostgreSQL 서비스 확인:
```bash
sudo systemctl status postgresql
```

2. PostgreSQL이 실행 중이 아니면 시작:
```bash
sudo systemctl start postgresql
```

3. 연결 테스트:
```bash
psql -U postgres -d blogs -c "SELECT 1;"
```

### 데이터베이스가 존재하지 않음

**증상:**
```
database "blogs" does not exist
```

**해결방법:**
```bash
sudo -u postgres createdb blogs
sudo -u postgres psql blogs < /srv/anemone/db_schema.sql
```

### 권한 오류

**증상:**
```
permission denied for relation blog_posts
```

**해결방법:**
```bash
sudo -u postgres psql blogs
blogs=# GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
blogs=# GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres;
blogs=# \q
```

### Go 모듈 오류

**증상:**
```
cannot find package "github.com/lib/pq"
```

**해결방법:**
```bash
cd /srv/anemone/engine
go mod tidy
go get github.com/lib/pq
```

### React 빌드 오류

**증상:**
```
Module not found: Error: Can't resolve 'react-router-dom'
```

**해결방법:**
```bash
cd /srv/anemone/renderer/react
rm -rf node_modules package-lock.json
npm install
npm run build
```

## 📊 데이터베이스 관리

### 데이터베이스 접속

```bash
sudo -u postgres psql blogs
```

### 유용한 명령어

```sql
-- 테이블 목록 보기
\dt

-- 블로그 포스트 조회
SELECT id, title, author, created_at FROM blog_posts;

-- 위키 페이지 조회
SELECT id, title, slug, version FROM wiki_pages;

-- 테이블 스키마 보기
\d blog_posts

-- 데이터베이스 종료
\q
```

### 데이터베이스 초기화 (모든 데이터 삭제)

```bash
sudo -u postgres psql blogs < /srv/anemone/db_schema.sql
```

## 🛠️ 개발 모드

React 개발 서버 (Hot Reload):

```bash
cd /srv/anemone/renderer/react
npm run dev
```

개발 서버 URL: `http://localhost:5173`

## 📝 API 테스트

### 블로그 목록 조회

```bash
curl -X POST http://localhost:8080/api/blog/list \
  -H "Content-Type: application/json" \
  -d '{"limit": 10, "offset": 0}'
```

### 위키 목록 조회

```bash
curl -X POST http://localhost:8080/api/wiki/list \
  -H "Content-Type: application/json" \
  -d '{"limit": 10, "offset": 0}'
```

### 블로그 검색

```bash
curl -X POST http://localhost:8080/api/blog/search \
  -H "Content-Type: application/json" \
  -d '{"keyword": "환영"}'
```

## 🔐 보안 설정 (프로덕션)

### PostgreSQL 비밀번호 변경

```bash
sudo -u postgres psql
postgres=# ALTER USER postgres PASSWORD 'strong_password_here';
```

### 환경 변수 파일 사용

`.env` 파일 생성:
```bash
DATABASE_URL="host=localhost port=5432 user=postgres password=strong_password dbname=blogs sslmode=require"
```

## 📦 프로덕션 배포

### 바이너리 빌드

```bash
# Engine
cd /srv/anemone/engine
go build -o engine main.go database.go

# Renderer
cd /srv/anemone/renderer
go build -o renderer main.go

# Gateway
cd /srv/anemone/gateway
go build -o gateway main.go
```

### systemd 서비스 설정

**/etc/systemd/system/nyase-engine.service:**
```ini
[Unit]
Description=Nyase Note Engine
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

**/etc/systemd/system/nyase-renderer.service:**
```ini
[Unit]
Description=Nyase Note Renderer
After=nyase-engine.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/srv/anemone
ExecStart=/srv/anemone/renderer/renderer
Restart=always

[Install]
WantedBy=multi-user.target
```

**/etc/systemd/system/nyase-gateway.service:**
```ini
[Unit]
Description=Nyase Note Gateway
After=nyase-renderer.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/srv/anemone
ExecStart=/srv/anemone/gateway/gateway
Restart=always

[Install]
WantedBy=multi-user.target
```

**서비스 활성화:**
```bash
sudo systemctl daemon-reload
sudo systemctl enable nyase-engine nyase-renderer nyase-gateway
sudo systemctl start nyase-engine nyase-renderer nyase-gateway
sudo systemctl status nyase-engine nyase-renderer nyase-gateway
```

## 🌐 Nginx 리버스 프록시

**/etc/nginx/sites-available/nyase-note:**
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

**활성화:**
```bash
sudo ln -s /etc/nginx/sites-available/nyase-note /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## 📚 추가 리소스

- [Anemone Framework 문서](./TECHNICAL_SPEC.md)
- [데이터베이스 스키마](./db_schema.sql)
- [React 앱 README](./renderer/react/README.md)

## 💡 팁

1. **개발 시**: React 개발 서버(`npm run dev`)를 사용하면 Hot Reload로 빠르게 개발 가능
2. **로그 확인**: `journalctl -u nyase-engine -f` (systemd 사용 시)
3. **데이터베이스 백업**: `pg_dump blogs > backup.sql`
4. **데이터베이스 복원**: `psql blogs < backup.sql`

---

**문제가 계속되면**: GitHub Issues에 올려주세요!

