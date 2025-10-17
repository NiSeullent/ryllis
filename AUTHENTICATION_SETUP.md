# 🔐 인증 및 권한 관리 시스템 설치 가이드

Anemone Framework의 Nyase Note에 인증 및 권한 관리 시스템을 추가하는 가이드입니다.

## 📋 개요

이 시스템은 다음 기능을 제공합니다:

- **사용자 인증**: 로그인, 로그아웃, 회원가입
- **프로필 관리**: 사용자 정보 수정, 비밀번호 변경
- **권한 관리**: 역할 기반 권한 (user, moderator, admin)
- **ACL 시스템**: 세밀한 접근 제어 규칙
- **사용자 관리**: 차단, 경고, 역할 변경
- **세션 관리**: JWT 기반 토큰 인증

## 🚀 설치 단계

### 1. 데이터베이스 마이그레이션

인증 시스템에 필요한 데이터베이스 테이블을 생성합니다.

```bash
cd /srv/anemone

# 마이그레이션 실행
./migrate_auth.sh
```

또는 수동으로 실행:

```bash
psql -h localhost -p 5432 -U postgres -d blogs -f db_migration_auth.sql
```

생성되는 테이블:
- `users`: 사용자 계정
- `user_sessions`: 세션 및 JWT 토큰
- `user_warnings`: 사용자 경고 이력
- `user_blocks`: 사용자 차단 이력
- `acl_rules`: ACL 규칙

### 2. Go 의존성 설치

```bash
cd engine
go mod tidy
```

필요한 패키지:
- `github.com/golang-jwt/jwt/v5`: JWT 토큰 처리
- `golang.org/x/crypto`: bcrypt 암호화
- `github.com/lib/pq`: PostgreSQL 드라이버

### 3. Engine 재빌드

```bash
cd /srv/anemone
make build-engine
```

또는:

```bash
cd engine
go build -o ../bin/engine
```

### 4. 서비스 재시작

```bash
# 기존 서비스 종료
pkill -f engine

# 서비스 재시작
cd /srv/anemone
./start.sh
```

## 🔑 기본 계정

마이그레이션 후 다음 기본 계정이 생성됩니다:

| 역할 | 아이디 | 비밀번호 | 설명 |
|------|--------|----------|------|
| 관리자 | admin | admin123 | 시스템 관리자 |
| 중재자 | moderator | admin123 | 커뮤니티 중재자 |
| 사용자 | testuser | admin123 | 테스트 계정 |

⚠️ **중요**: 운영 환경에서는 반드시 기본 비밀번호를 변경하세요!

## 📡 API 엔드포인트

### 인증 API

#### 로그인
```
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}

Response:
{
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@nyasenote.local",
    "nickname": "Administrator",
    "role": "admin",
    ...
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### 회원가입
```
POST /api/auth/register
Content-Type: application/json

{
  "username": "newuser",
  "email": "user@example.com",
  "password": "securepassword",
  "nickname": "New User"
}

Response:
{
  "message": "user created successfully",
  "user_id": 4
}
```

#### 로그아웃
```
POST /api/auth/logout
Content-Type: application/json

{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}

Response:
{
  "message": "logged out successfully"
}
```

### 사용자 API

#### 프로필 조회
```
POST /api/users/profile/get
Content-Type: application/json

{
  "username": "admin"
}

Response:
{
  "id": 1,
  "username": "admin",
  "email": "admin@nyasenote.local",
  "nickname": "Administrator",
  "bio": "시스템 관리자",
  "role": "admin",
  ...
}
```

#### 프로필 수정
```
POST /api/users/profile/update
Content-Type: application/json
Authorization: Bearer <token>

{
  "user_id": 1,
  "nickname": "Super Admin",
  "email": "admin@example.com",
  "bio": "Updated bio"
}
```

#### 비밀번호 변경
```
POST /api/users/password
Content-Type: application/json
Authorization: Bearer <token>

{
  "user_id": 1,
  "old_password": "admin123",
  "new_password": "newsecurepass"
}

Response:
{
  "message": "password changed successfully"
}
```

### 관리자 API

#### 사용자 목록 조회
```
POST /api/admin/users/list
Content-Type: application/json
Authorization: Bearer <admin_token>

{
  "limit": 50,
  "offset": 0
}

Response:
[
  {
    "id": 1,
    "username": "admin",
    "email": "admin@nyasenote.local",
    ...
  },
  ...
]
```

#### 사용자 차단
```
POST /api/admin/users/block
Content-Type: application/json
Authorization: Bearer <admin_token>

{
  "user_id": 3,
  "blocked_by": 1,
  "type": "temporary",
  "reason": "spam",
  "duration": 7
}

Response:
{
  "message": "user blocked successfully"
}
```

#### 사용자 차단 해제
```
POST /api/admin/users/unblock
Content-Type: application/json
Authorization: Bearer <admin_token>

{
  "user_id": 3
}

Response:
{
  "message": "user unblocked successfully"
}
```

#### 경고 추가
```
POST /api/admin/users/warn
Content-Type: application/json
Authorization: Bearer <admin_token>

{
  "user_id": 3,
  "issued_by": 1,
  "reason": "inappropriate content"
}

Response:
{
  "message": "warning added successfully"
}
```

#### 역할 변경
```
POST /api/admin/users/role
Content-Type: application/json
Authorization: Bearer <admin_token>

{
  "user_id": 3,
  "role": "moderator"
}

Response:
{
  "message": "role updated successfully"
}
```

#### 차단된 사용자 목록
```
POST /api/admin/users/blocked
Content-Type: application/json
Authorization: Bearer <admin_token>

Response:
[
  {
    "id": 3,
    "username": "blockeduser",
    "is_blocked": true,
    "block_reason": "spam",
    ...
  }
]
```

### ACL API

#### ACL 규칙 조회
```
POST /api/admin/acl/list
Content-Type: application/json
Authorization: Bearer <admin_token>

Response:
[
  {
    "id": 1,
    "resource_type": "*",
    "resource_pattern": "*",
    "action": "*",
    "role": "admin",
    "allow": true,
    "priority": 100,
    ...
  },
  ...
]
```

#### ACL 규칙 추가
```
POST /api/admin/acl/add
Content-Type: application/json
Authorization: Bearer <admin_token>

{
  "resource_type": "wiki",
  "resource_pattern": "/wiki/protected-*",
  "action": "edit",
  "role": "moderator",
  "allow": true,
  "priority": 90,
  "created_by": 1
}

Response:
{
  "id": 10,
  "resource_type": "wiki",
  ...
}
```

#### ACL 규칙 삭제
```
POST /api/admin/acl/delete
Content-Type: application/json
Authorization: Bearer <admin_token>

{
  "rule_id": 10
}

Response:
{
  "message": "ACL rule deleted successfully"
}
```

#### 권한 확인
```
POST /api/admin/acl/check
Content-Type: application/json
Authorization: Bearer <token>

{
  "username": "testuser",
  "role": "user",
  "resource_type": "wiki",
  "resource_path": "/wiki/main-page",
  "action": "edit"
}

Response:
{
  "allowed": false
}
```

## 🧪 테스트

### 1. 로그인 테스트

```bash
curl -X POST http://localhost:9001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

### 2. 프로필 조회 테스트

```bash
curl -X POST http://localhost:9001/api/users/profile/get \
  -H "Content-Type: application/json" \
  -d '{"username":"admin"}'
```

### 3. 사용자 목록 조회 테스트 (관리자)

```bash
# 먼저 토큰 발급
TOKEN=$(curl -s -X POST http://localhost:9001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r '.token')

# 사용자 목록 조회
curl -X POST http://localhost:9001/api/admin/users/list \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"limit":50,"offset":0}'
```

## 🔧 환경 변수

`.env` 파일 또는 환경 변수로 설정:

```bash
# 데이터베이스
DATABASE_URL="host=localhost port=5432 user=postgres password=postgres dbname=blogs sslmode=disable"

# JWT 비밀키 (jwt.go에서 수정)
JWT_SECRET="your-secret-key-here"

# 서버 포트
ENGINE_PORT=9001
```

## 📊 데이터베이스 스키마

### users 테이블

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | SERIAL | 사용자 ID |
| username | VARCHAR(50) | 아이디 (고유) |
| email | VARCHAR(255) | 이메일 (고유) |
| password_hash | VARCHAR(255) | bcrypt 해시 |
| nickname | VARCHAR(100) | 닉네임 |
| bio | TEXT | 자기소개 |
| role | VARCHAR(20) | 역할 (user/moderator/admin) |
| is_blocked | BOOLEAN | 차단 여부 |
| block_reason | TEXT | 차단 사유 |
| block_until | TIMESTAMP | 차단 만료 시각 |
| warning_count | INTEGER | 경고 횟수 |
| edit_count | INTEGER | 기여 횟수 |
| created_at | TIMESTAMP | 생성 시각 |
| updated_at | TIMESTAMP | 수정 시각 |
| last_login | TIMESTAMP | 마지막 로그인 |

### acl_rules 테이블

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | SERIAL | 규칙 ID |
| resource_type | VARCHAR(50) | 리소스 타입 (wiki/blog/*) |
| resource_pattern | VARCHAR(255) | 리소스 패턴 (/wiki/*) |
| action | VARCHAR(50) | 액션 (read/edit/delete/*) |
| role | VARCHAR(20) | 대상 역할 |
| username | VARCHAR(50) | 특정 사용자 |
| allow | BOOLEAN | 허용/거부 |
| priority | INTEGER | 우선순위 |
| created_at | TIMESTAMP | 생성 시각 |
| created_by | INTEGER | 생성자 ID |

## 🛡️ 보안 권장사항

1. **비밀번호 정책**
   - 최소 8자 이상
   - 대문자, 소문자, 숫자, 특수문자 조합 권장
   - 정기적인 비밀번호 변경

2. **JWT 토큰**
   - 비밀키를 환경 변수로 관리
   - 토큰 만료 시간 설정 (현재 7일)
   - HTTPS 사용 권장

3. **데이터베이스**
   - 운영 환경에서는 강력한 DB 비밀번호 사용
   - SSL 연결 활성화
   - 정기적인 백업

4. **ACL 규칙**
   - Deny 규칙이 Allow 규칙보다 우선
   - 세밀한 권한 설정으로 보안 강화
   - 정기적인 규칙 검토

## 🐛 트러블슈팅

### 데이터베이스 연결 실패

```bash
# PostgreSQL 서비스 확인
sudo systemctl status postgresql

# 포트 확인
sudo netstat -tulpn | grep 5432

# 연결 테스트
psql -h localhost -p 5432 -U postgres -d blogs
```

### JWT 토큰 오류

`jwt.go` 파일에서 `jwtSecret` 변수 확인:
```go
var jwtSecret = []byte("your-secret-key-here")
```

### 권한 오류

ACL 규칙 확인:
```sql
SELECT * FROM acl_rules ORDER BY priority DESC;
```

## 📚 추가 정보

- 프론트엔드 인증 가이드: `/srv/anemone/renderer/react/AUTH_FEATURES.md`
- 기술 명세서: `/srv/anemone/TECHNICAL_SPEC.md`
- 프로젝트 문서: `/srv/anemone/NYASE_NOTE.md`

## 🎉 완료!

인증 시스템이 성공적으로 설치되었습니다. 이제 다음을 수행할 수 있습니다:

✅ 사용자 회원가입 및 로그인  
✅ 역할 기반 권한 관리  
✅ ACL 규칙으로 세밀한 접근 제어  
✅ 사용자 차단 및 경고  
✅ 프로필 및 비밀번호 관리  

---

**Version**: 1.0.0  
**Date**: 2025-10-11  
**Framework**: Anemone + Go + PostgreSQL

