# 🧪 인증 API 테스트 가이드

Nyase Note 인증 시스템의 API를 테스트하는 방법입니다.

## 🚀 시작하기

### 필수 조건
- curl 또는 httpie 설치
- jq (JSON 파싱용, 선택사항)
- 마이그레이션 완료
- Engine 서비스 실행 중

### 서비스 확인

```bash
# Engine이 실행 중인지 확인
ps aux | grep engine

# 포트 확인
sudo netstat -tulpn | grep 9001
```

## 📡 API 테스트

### 1. 로그인 테스트

```bash
# 관리자 로그인
curl -X POST http://localhost:9001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "admin123"
  }' | jq '.'

# 예상 응답
{
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@nyasenote.local",
    "nickname": "Administrator",
    "role": "admin",
    "is_blocked": false,
    "warning_count": 0,
    "edit_count": 0,
    ...
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### 2. 회원가입 테스트

```bash
# 새 사용자 등록
curl -X POST http://localhost:9001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "newuser",
    "email": "newuser@example.com",
    "password": "securepass123",
    "nickname": "New User"
  }' | jq '.'

# 예상 응답
{
  "message": "user created successfully",
  "user_id": 4
}
```

### 3. 프로필 조회

```bash
# 사용자 프로필 조회
curl -X POST http://localhost:9001/api/users/profile/get \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin"
  }' | jq '.'
```

### 4. 토큰 사용 (프로필 수정)

```bash
# 1. 로그인하여 토큰 받기
TOKEN=$(curl -s -X POST http://localhost:9001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r '.token')

echo "Token: $TOKEN"

# 2. 토큰으로 프로필 수정
curl -X POST http://localhost:9001/api/users/profile/update \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "user_id": 1,
    "nickname": "Super Admin",
    "email": "admin@example.com",
    "bio": "System Administrator"
  }' | jq '.'
```

### 5. 비밀번호 변경

```bash
curl -X POST http://localhost:9001/api/users/password \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "user_id": 1,
    "old_password": "admin123",
    "new_password": "newpassword123"
  }' | jq '.'
```

### 6. 관리자 기능 - 사용자 목록

```bash
# 관리자 토큰으로 사용자 목록 조회
curl -X POST http://localhost:9001/api/admin/users/list \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "limit": 50,
    "offset": 0
  }' | jq '.'
```

### 7. 사용자 차단

```bash
# 사용자 영구 차단
curl -X POST http://localhost:9001/api/admin/users/block \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "user_id": 3,
    "blocked_by": 1,
    "type": "permanent",
    "reason": "spam and abuse"
  }' | jq '.'

# 사용자 일시 차단 (7일)
curl -X POST http://localhost:9001/api/admin/users/block \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "user_id": 3,
    "blocked_by": 1,
    "type": "temporary",
    "reason": "inappropriate content",
    "duration": 7
  }' | jq '.'
```

### 8. 차단 해제

```bash
curl -X POST http://localhost:9001/api/admin/users/unblock \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "user_id": 3
  }' | jq '.'
```

### 9. 경고 추가

```bash
curl -X POST http://localhost:9001/api/admin/users/warn \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "user_id": 3,
    "issued_by": 1,
    "reason": "posting inappropriate content"
  }' | jq '.'
```

### 10. 역할 변경

```bash
# 사용자를 중재자로 승격
curl -X POST http://localhost:9001/api/admin/users/role \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "user_id": 3,
    "role": "moderator"
  }' | jq '.'
```

### 11. ACL 규칙 조회

```bash
curl -X POST http://localhost:9001/api/admin/acl/list \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" | jq '.'
```

### 12. ACL 규칙 추가

```bash
# 보호된 위키 페이지 편집 권한 (중재자만)
curl -X POST http://localhost:9001/api/admin/acl/add \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "resource_type": "wiki",
    "resource_pattern": "/wiki/protected-page",
    "action": "edit",
    "role": "moderator",
    "allow": true,
    "priority": 95,
    "created_by": 1
  }' | jq '.'

# 특정 사용자 편집 금지
curl -X POST http://localhost:9001/api/admin/acl/add \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "resource_type": "*",
    "resource_pattern": "*",
    "action": "edit",
    "username": "baduser",
    "allow": false,
    "priority": 100,
    "created_by": 1
  }' | jq '.'
```

### 13. ACL 규칙 삭제

```bash
curl -X POST http://localhost:9001/api/admin/acl/delete \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "rule_id": 10
  }' | jq '.'
```

### 14. 권한 확인

```bash
# 사용자가 위키 페이지를 편집할 수 있는지 확인
curl -X POST http://localhost:9001/api/admin/acl/check \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "username": "testuser",
    "role": "user",
    "resource_type": "wiki",
    "resource_path": "/wiki/main-page",
    "action": "edit"
  }' | jq '.'

# 예상 응답
{
  "allowed": false
}
```

### 15. 로그아웃

```bash
curl -X POST http://localhost:9001/api/auth/logout \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"token\": \"$TOKEN\"
  }" | jq '.'
```

## 🔄 종합 테스트 스크립트

전체 흐름을 테스트하는 스크립트:

```bash
#!/bin/bash

API_URL="http://localhost:9001"

echo "=== 1. 회원가입 ==="
curl -s -X POST $API_URL/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser2",
    "email": "test2@example.com",
    "password": "testpass123",
    "nickname": "Test User 2"
  }' | jq '.'

echo -e "\n=== 2. 로그인 ==="
TOKEN=$(curl -s -X POST $API_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "admin123"
  }' | jq -r '.token')

echo "Token: $TOKEN"

echo -e "\n=== 3. 사용자 목록 ==="
curl -s -X POST $API_URL/api/admin/users/list \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"limit":10,"offset":0}' | jq '.[] | {id, username, role}'

echo -e "\n=== 4. ACL 규칙 조회 ==="
curl -s -X POST $API_URL/api/admin/acl/list \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" | jq '.[] | {id, resource_type, action, role, allow}'

echo -e "\n=== 5. 프로필 조회 ==="
curl -s -X POST $API_URL/api/users/profile/get \
  -H "Content-Type: application/json" \
  -d '{"username":"admin"}' | jq '{username, nickname, role, edit_count}'

echo -e "\n=== 테스트 완료 ==="
```

스크립트 저장 및 실행:

```bash
# 스크립트 저장
cat > test_auth_api.sh << 'EOF'
[위의 스크립트 내용]
EOF

# 실행 권한 부여
chmod +x test_auth_api.sh

# 실행
./test_auth_api.sh
```

## 📊 응답 상태 코드

| 코드 | 의미 |
|------|------|
| 200 | 성공 |
| 400 | 잘못된 요청 (입력 검증 실패) |
| 401 | 인증 실패 (잘못된 자격 증명) |
| 403 | 권한 없음 |
| 404 | 리소스를 찾을 수 없음 |
| 500 | 서버 내부 오류 |
| 503 | 서비스 사용 불가 (DB 연결 실패 등) |

## 🐛 문제 해결

### Engine이 응답하지 않음

```bash
# Engine 로그 확인
tail -f /srv/anemone/logs/engine.log

# Engine 재시작
pkill -f engine
cd /srv/anemone && ./bin/engine
```

### 토큰 오류

```bash
# 토큰 검증
echo $TOKEN | cut -d. -f2 | base64 -d | jq '.'
```

### 데이터베이스 확인

```bash
# 사용자 확인
psql -h localhost -U postgres -d blogs -c "SELECT id, username, role FROM users;"

# ACL 규칙 확인
psql -h localhost -U postgres -d blogs -c "SELECT * FROM acl_rules ORDER BY priority DESC;"
```

## 📚 참고 자료

- 인증 설정 가이드: `/srv/anemone/AUTHENTICATION_SETUP.md`
- 프론트엔드 문서: `/srv/anemone/renderer/react/AUTH_FEATURES.md`
- 기술 명세서: `/srv/anemone/TECHNICAL_SPEC.md`

---

**Happy Testing! 🎉**

