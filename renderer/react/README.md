# 🌸 Nyase Note

> 블로그와 위키가 하나로 - 미디어위키 + 오픈나무 + 모던 블로그 스타일

## 소개

Nyase Note는 Anemone Framework를 기반으로 한 통합 블로그+위키 플랫폼입니다. 미디어위키의 강력한 위키 기능과 오픈나무의 직관적인 인터페이스, 그리고 모던 블로그의 세련된 디자인을 결합했습니다.

## 주요 기능

### 📝 블로그
- 마크다운 지원으로 아름다운 포스트 작성
- 카테고리와 태그 시스템
- 실시간 미리보기
- 검색 및 필터링

### 📚 위키
- 버전 관리 시스템
- 히스토리 추적 및 되돌리기
- 위키 링크 (`[[문서 이름]]`)
- 문서 보호 기능

### 🔍 검색
- 블로그와 위키 통합 검색
- 키워드 하이라이트
- 필터링 옵션

### 🏷️ 기타
- 태그 기반 분류
- 반응형 디자인
- 다크 모드 지원 (향후 추가 예정)

## 기술 스택

### Frontend
- React 19.2
- React Router DOM 6.22
- Marked (마크다운 파서)
- Vite 7.1

### Backend
- Anemone Framework
- PostgreSQL
- Go 1.24

## 설치 및 실행

### 1. 데이터베이스 설정

```bash
# PostgreSQL 설치 (Ubuntu/Debian)
sudo apt-get install postgresql postgresql-contrib

# 데이터베이스 생성
sudo -u postgres createdb blogs

# 스키마 초기화
sudo -u postgres psql blogs < /srv/anemone/db_schema.sql
```

### 2. Go 의존성 설치

```bash
cd /srv/anemone/engine
go mod tidy
go get github.com/lib/pq
```

### 3. React 앱 빌드

```bash
cd /srv/anemone/renderer/react
npm install
npm run build
```

### 4. Anemone 서버 실행

```bash
cd /srv/anemone

# Engine 실행
cd engine
go run main.go database.go &

# Renderer 실행
cd ../renderer
go run main.go &

# Gateway 실행
cd ../gateway
go run main.go &
```

또는 Makefile 사용:

```bash
make engine &
make renderer &
make gateway &
```

### 5. 접속

브라우저에서 `http://localhost:8080` 접속

## 개발 모드

```bash
cd /srv/anemone/renderer/react
npm run dev
```

개발 서버는 `http://localhost:5173`에서 실행됩니다.

## 환경 변수

### Engine

```bash
# 데이터베이스 연결
export DATABASE_URL="host=localhost port=5432 user=postgres password=postgres dbname=blogs sslmode=disable"

# 사이트 경로
export ANEMONE_SITE_PATH="./site/sites"
```

### Renderer

```bash
# 템플릿 경로
export ANEMONE_TEMPLATES_PATH="./renderer/react/dist"
```

## 프로젝트 구조

```
/srv/anemone/
├── engine/               # 라우팅 엔진
│   ├── main.go
│   └── database.go      # PostgreSQL 핸들러
├── renderer/            # 렌더링 서버
│   ├── main.go
│   └── react/           # React 앱
│       ├── src/
│       │   ├── pages/   # 페이지 컴포넌트
│       │   ├── App.jsx
│       │   └── App.css
│       └── package.json
├── gateway/             # HTTP 게이트웨이
│   └── main.go
├── site/
│   └── sites/
│       └── main.ruststx # 라우트 정의
└── db_schema.sql        # 데이터베이스 스키마
```

## 라우트

### 페이지

- `/` - 홈페이지
- `/blog` - 블로그 목록
- `/blog/:id` - 블로그 상세
- `/blog/new` - 블로그 작성
- `/blog/:id/edit` - 블로그 수정
- `/wiki` - 위키 목록
- `/wiki/:slug` - 위키 상세
- `/wiki/new` - 위키 작성
- `/wiki/:slug/edit` - 위키 수정
- `/search` - 검색

### API

- `GET /api/blog/list` - 블로그 목록
- `GET /api/blog/get` - 블로그 조회
- `POST /api/blog/create` - 블로그 생성
- `PUT /api/blog/update` - 블로그 수정
- `DELETE /api/blog/delete` - 블로그 삭제
- `GET /api/blog/search` - 블로그 검색
- `GET /api/wiki/list` - 위키 목록
- `GET /api/wiki/get` - 위키 조회
- `POST /api/wiki/create` - 위키 생성
- `PUT /api/wiki/update` - 위키 수정
- `GET /api/wiki/history` - 위키 히스토리
- `GET /api/wiki/search` - 위키 검색

## 위키 문법

### 기본 마크다운

```markdown
# 제목 1
## 제목 2
### 제목 3

**굵게** *기울임* `코드`

- 목록 항목 1
- 목록 항목 2

1. 번호 목록 1
2. 번호 목록 2

[링크](https://example.com)
```

### 위키 링크

```
[[문서 이름]]           # 기본 링크
[[문서|표시 텍스트]]    # 커스텀 텍스트
```

## 커스터마이징

### 색상 테마

`/srv/anemone/renderer/react/src/App.css`의 CSS 변수를 수정하세요:

```css
:root {
  --primary-color: #e91e63;      /* 주 색상 */
  --secondary-color: #673ab7;    /* 부 색상 */
  --bg-color: #ffffff;           /* 배경색 */
  --text-primary: #1a1a1a;       /* 텍스트 색상 */
}
```

## 문제 해결

### 데이터베이스 연결 실패

```bash
# PostgreSQL 서비스 확인
sudo systemctl status postgresql

# 연결 테스트
psql -U postgres -d blogs -c "SELECT 1;"
```

### 빌드 오류

```bash
# 캐시 삭제 후 재빌드
cd /srv/anemone/renderer/react
rm -rf node_modules dist
npm install
npm run build
```

### 포트 충돌

기본 포트:
- Engine: 9001
- Renderer: 9002
- Gateway: 8080

`main.go` 파일에서 포트를 변경할 수 있습니다.

## 기여

기여는 언제나 환영합니다! Pull Request를 보내주세요.

## 라이선스

MIT License

## 크레딧

- Anemone Framework
- React
- PostgreSQL
- Marked.js

---

**개발**: 2025  
**버전**: 1.0.0  
**프레임워크**: Anemone
