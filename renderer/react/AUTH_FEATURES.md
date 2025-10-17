# 🔐 계정 및 권한 관리 시스템

Nyase Note에 추가된 완전한 계정 및 권한 관리 시스템입니다.

## 📋 구현된 기능

### 1. 인증 시스템

#### 로그인/로그아웃
- **경로**: `/login`, `/logout`
- **기능**:
  - 아이디/비밀번호 인증
  - 로그인 상태 유지 (localStorage)
  - JWT 토큰 기반 인증
  - 자동 로그아웃

#### 회원가입
- **경로**: `/register`
- **기능**:
  - 아이디, 닉네임, 이메일, 비밀번호 입력
  - 유효성 검증 (아이디 4-20자, 비밀번호 8자 이상)
  - 이용약관 동의
  - 중복 확인

### 2. 사용자 프로필

#### 프로필 페이지
- **경로**: `/user/:username`
- **기능**:
  - 사용자 정보 조회 (닉네임, 역할, 가입일, 기여 수, 경고 수)
  - 프로필 수정 (본인만)
  - 비밀번호 변경
  - 자기소개 편집
  - 활동 내역 표시

### 3. 관리자 기능

#### 회원 관리
- **경로**: `/admin/users`
- **권한**: 관리자만 접근
- **기능**:
  - **사용자 목록 조회**
    - 전체 사용자 목록
    - 상세 정보 (아이디, 이메일, 가입일, 기여 수, 경고 수)
    - 차단 상태 표시
  
  - **역할 변경**
    - 사용자 → 중재자 → 관리자
    - 즉시 적용
  
  - **경고 시스템**
    - 경고 추가 (사유 입력)
    - 경고 누적 횟수 표시
    - 경고 3회 시 자동 조치 (옵션)
  
  - **차단 관리**
    - 영구 차단: 무기한 접근 제한
    - 일시 차단: 기간 지정 (일 단위)
    - 차단 사유 입력 필수
    - 차단 해제 기능

#### 권한 및 ACL 관리
- **경로**: `/admin/permissions`
- **권한**: 관리자만 접근
- **기능**:
  - **기본 권한 체계**
    - 관리자: 모든 권한
    - 중재자: 편집, 신고 관리, 경고
    - 사용자: 읽기, 편집, 생성
  
  - **ACL (Access Control List) 규칙**
    - 리소스 타입: wiki, blog, comment
    - 액션: read, edit, delete, create
    - 규칙 타입: Allow / Deny
    - 대상: 역할 또는 특정 사용자
    - 리소스 패턴 매칭 (와일드카드 지원)

### 4. UI/UX 개선

#### 헤더 통합
- 로그인 상태 표시
- 사용자 닉네임 + 역할 배지
- 빠른 접근 메뉴
  - 내 프로필
  - 관리 메뉴 (관리자만)
  - 로그아웃

#### 사이드바 개인화
- 로그인 전: 로그인/회원가입 링크
- 로그인 후: 내 활동 섹션
- 관리자: 관리 메뉴 추가

## 🎯 권한 체계

### 역할별 권한

```
┌─────────────┬──────────┬──────────┬──────────┬──────────┐
│    기능      │  관리자  │  중재자  │  사용자  │  비로그인 │
├─────────────┼──────────┼──────────┼──────────┼──────────┤
│ 읽기        │    ✓     │    ✓     │    ✓     │    ✓     │
│ 편집        │    ✓     │    ✓     │    ✓     │    ✗     │
│ 생성        │    ✓     │    ✓     │    ✓     │    ✗     │
│ 삭제        │    ✓     │    ✓     │  본인만  │    ✗     │
│ 회원 관리    │    ✓     │    ✗     │    ✗     │    ✗     │
│ 권한 관리    │    ✓     │    ✗     │    ✗     │    ✗     │
│ 보호 문서    │    ✓     │    ✓     │   읽기   │   읽기   │
└─────────────┴──────────┴──────────┴──────────┴──────────┘
```

### ACL 규칙 예시

#### 1. 특정 문서 편집 제한
```javascript
{
  resource_type: "wiki",
  resource_pattern: "/wiki/protected-page",
  action: "edit",
  role: "moderator",
  allow: true
}
```
→ /wiki/protected-page는 중재자 이상만 편집 가능

#### 2. 특정 사용자 차단
```javascript
{
  resource_type: "*",
  resource_pattern: "*",
  action: "edit",
  user: "baduser",
  allow: false
}
```
→ baduser는 모든 편집 불가

#### 3. 카테고리별 권한
```javascript
{
  resource_type: "blog",
  resource_pattern: "/blog/admin/*",
  action: "*",
  role: "admin",
  allow: true
}
```
→ /blog/admin/* 하위 글은 관리자만 접근 가능

## 📡 API 엔드포인트

### 인증 API
```
POST   /api/auth/login           # 로그인
POST   /api/auth/register        # 회원가입
POST   /api/auth/logout          # 로그아웃
```

### 사용자 API
```
GET    /api/users/:username      # 프로필 조회
PUT    /api/users/profile        # 프로필 수정
PUT    /api/users/password       # 비밀번호 변경
```

### 관리자 API
```
GET    /api/admin/users          # 사용자 목록
POST   /api/admin/users/:id/block      # 차단
POST   /api/admin/users/:id/unblock    # 차단 해제
POST   /api/admin/users/:id/warn       # 경고
PUT    /api/admin/users/:id/role       # 역할 변경
PUT    /api/admin/users/:id/permissions # 권한 수정
GET    /api/admin/blocked        # 차단 목록
GET    /api/admin/acl            # ACL 규칙 조회
POST   /api/admin/acl            # ACL 규칙 추가
DELETE /api/admin/acl/:id        # ACL 규칙 삭제
```

## 🏗️ 구조

### 파일 구조
```
src/
├── contexts/
│   └── AuthContext.jsx          # 인증 상태 관리
├── utils/
│   └── authAPI.js               # API 함수
├── pages/
│   ├── auth/
│   │   ├── LoginPage.jsx        # 로그인
│   │   └── RegisterPage.jsx     # 회원가입
│   ├── user/
│   │   └── ProfilePage.jsx      # 프로필
│   └── admin/
│       ├── UserManagementPage.jsx       # 회원 관리
│       └── PermissionManagementPage.jsx # 권한 관리
└── App.jsx                      # 라우팅 + AuthProvider
```

### AuthContext Hook
```javascript
const {
  user,              // 현재 사용자 정보
  isAuthenticated,   // 로그인 여부
  login,             // 로그인 함수
  logout,            // 로그아웃 함수
  updateUser,        // 사용자 정보 업데이트
  hasPermission,     // 권한 확인
  canEdit,           // 편집 가능 여부
  canDelete,         // 삭제 가능 여부
  isAdmin,           // 관리자 여부
  isModerator        // 중재자 여부
} = useAuth()
```

## 🔒 보안 기능

### 1. 인증
- JWT 토큰 기반 인증
- 로컬 스토리지에 암호화 저장
- 자동 만료 및 갱신

### 2. 비밀번호
- 최소 8자 이상 요구
- 서버 측 해시 처리 (bcrypt)
- 비밀번호 변경 시 이전 비밀번호 확인

### 3. 권한 검증
- 서버 측 권한 검증
- ACL 규칙 우선순위 처리
- Deny 규칙 우선 적용

### 4. 차단 시스템
- IP 기반 차단 (옵션)
- 계정 차단
- 영구/일시 차단 구분

## 🚀 사용 방법

### 1. 관리자 계정 생성
```bash
# 데이터베이스에 직접 관리자 생성
INSERT INTO users (username, password, role, email) 
VALUES ('admin', 'hashed_password', 'admin', 'admin@example.com');
```

### 2. 첫 로그인
1. `/login` 접속
2. 관리자 계정으로 로그인
3. 헤더에 "관리" 메뉴 표시 확인

### 3. 사용자 관리
1. `/admin/users` 접속
2. 사용자 목록 확인
3. 원하는 사용자 선택
4. 역할 변경 / 경고 / 차단 실행

### 4. ACL 규칙 추가
1. `/admin/permissions` 접속
2. "규칙 추가" 클릭
3. 리소스 타입, 패턴, 액션 설정
4. 대상 (역할 또는 사용자) 선택
5. Allow/Deny 선택
6. 저장

## 📚 참고 자료

### 더시드위키 참고 기능
- ✅ 역할 기반 권한 (admin, moderator, user)
- ✅ ACL 규칙 시스템
- ✅ 차단 시스템 (영구/일시)
- ✅ 경고 시스템
- ✅ 보호된 문서

### 미디어위키 참고 기능
- ✅ 사용자 그룹
- ✅ 권한 매트릭스
- ✅ 차단 관리
- ✅ 기여 추적

## 🎨 디자인

- shadcn/ui 컴포넌트 사용
- Tailwind CSS 스타일링
- 나무위키 스타일 3단 레이아웃
- 반응형 디자인
- 플랫 디자인 원칙

## 📦 빌드 결과

```
dist/assets/index-BF6higPE.css   17.46 kB │ gzip:   4.24 kB
dist/assets/index-CdYHSVKL.js   362.38 kB │ gzip: 104.35 kB
```

## 🔧 TODO (향후 개선)

- [ ] 2FA (이중 인증)
- [ ] 소셜 로그인 (OAuth)
- [ ] 이메일 인증
- [ ] 비밀번호 찾기
- [ ] 활동 로그
- [ ] IP 차단
- [ ] 신고 시스템
- [ ] 사용자 그룹
- [ ] 세션 관리
- [ ] CAPTCHA

---

**Version**: 1.0.0  
**Date**: 2025-10-11  
**Framework**: Anemone + React 19 + Tailwind CSS + shadcn/ui

