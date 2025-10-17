-- 인증 및 권한 관리 시스템 마이그레이션
-- 실행 순서: db_schema.sql 이후에 실행
-- 사용자 테이블
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    nickname VARCHAR(100),
    bio TEXT,
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
    is_blocked BOOLEAN DEFAULT false,
    block_reason TEXT,
    block_until TIMESTAMP,
    warning_count INTEGER DEFAULT 0,
    edit_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    last_login TIMESTAMP DEFAULT NOW()
);

-- 사용자 세션 테이블
CREATE TABLE user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 사용자 경고 테이블
CREATE TABLE user_warnings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    issued_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 사용자 차단 테이블
CREATE TABLE user_blocks (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    blocked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    block_type VARCHAR(20) CHECK (block_type IN ('temporary', 'permanent')),
    reason TEXT NOT NULL,
    block_until TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ACL (Access Control List) 규칙 테이블
CREATE TABLE acl_rules (
    id SERIAL PRIMARY KEY,
    resource_type VARCHAR(50) NOT NULL, -- 'wiki', 'blog', 'comment', '*'
    resource_pattern VARCHAR(255) NOT NULL, -- '/wiki/protected-*', '/blog/admin/*', '*'
    action VARCHAR(50) NOT NULL, -- 'read', 'edit', 'delete', 'create', '*'
    role VARCHAR(20), -- 'user', 'moderator', 'admin', NULL (특정 사용자용)
    username VARCHAR(50), -- 특정 사용자 대상, NULL (역할 기반)
    allow BOOLEAN NOT NULL DEFAULT true, -- true: 허용, false: 거부
    priority INTEGER DEFAULT 0, -- 우선순위 (높을수록 우선)
    created_at TIMESTAMP DEFAULT NOW(),
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- 인덱스 생성
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_is_blocked ON users(is_blocked);
CREATE INDEX idx_users_created_at ON users(created_at DESC);

CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_token ON user_sessions(token);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);

CREATE INDEX idx_user_warnings_user_id ON user_warnings(user_id);
CREATE INDEX idx_user_blocks_user_id ON user_blocks(user_id);

CREATE INDEX idx_acl_rules_resource_type ON acl_rules(resource_type);
CREATE INDEX idx_acl_rules_role ON acl_rules(role);
CREATE INDEX idx_acl_rules_username ON acl_rules(username);
CREATE INDEX idx_acl_rules_priority ON acl_rules(priority DESC);

-- 기본 관리자 계정 생성
-- 비밀번호: admin123 (실제 운영 환경에서는 반드시 변경할 것!)
-- bcrypt hash for "admin123" - cost 12
INSERT INTO users (username, email, password_hash, nickname, role, bio) VALUES
('admin', 'admin@nyasenote.local', '$2a$12$/MA2yx9cHKhBOdgLBGDteeHdj0635IDySnOFEWCtpgZKTAqqtJqPG', 'Administrator', 'admin', '시스템 관리자'),
('moderator', 'mod@nyasenote.local', '$2a$12$/MA2yx9cHKhBOdgLBGDteeHdj0635IDySnOFEWCtpgZKTAqqtJqPG', 'Moderator', 'moderator', '커뮤니티 중재자'),
('testuser', 'test@nyasenote.local', '$2a$12$/MA2yx9cHKhBOdgLBGDteeHdj0635IDySnOFEWCtpgZKTAqqtJqPG', '테스트 유저', 'user', '일반 사용자');

-- blog_posts와 wiki_pages의 author/editor를 users 테이블과 연결하도록 수정
-- 기존 데이터의 author/editor 업데이트
UPDATE blog_posts SET author = 'admin' WHERE author = 'admin' OR author IS NULL OR author = '';
UPDATE wiki_pages SET editor = 'admin' WHERE editor = 'admin' OR editor IS NULL OR editor = '';

-- 외래 키 제약 조건 추가 (선택 사항 - 기존 데이터와의 호환성 고려)
-- ALTER TABLE blog_posts ADD CONSTRAINT fk_blog_author 
--     FOREIGN KEY (author) REFERENCES users(username) ON DELETE SET DEFAULT;
-- ALTER TABLE wiki_pages ADD CONSTRAINT fk_wiki_editor 
--     FOREIGN KEY (editor) REFERENCES users(username) ON DELETE SET DEFAULT;

-- 기본 ACL 규칙 예시
INSERT INTO acl_rules (resource_type, resource_pattern, action, role, allow, priority) VALUES
-- 관리자는 모든 것 허용
('*', '*', '*', 'admin', true, 100),

-- 중재자는 대부분 허용
('wiki', '*', 'edit', 'moderator', true, 90),
('blog', '*', 'edit', 'moderator', true, 90),
('wiki', '*', 'delete', 'moderator', true, 90),
('blog', '*', 'delete', 'moderator', true, 90),

-- 일반 사용자는 읽기, 편집, 생성만 가능
('wiki', '*', 'read', 'user', true, 50),
('wiki', '*', 'edit', 'user', true, 50),
('wiki', '*', 'create', 'user', true, 50),
('blog', '*', 'read', 'user', true, 50),
('blog', '*', 'edit', 'user', true, 50),
('blog', '*', 'create', 'user', true, 50),

-- 보호된 문서는 중재자 이상만 편집 가능 (예시)
('wiki', '/wiki/main-page', 'edit', 'moderator', true, 95),
('wiki', '/wiki/main-page', 'edit', 'user', false, 95);

-- 세션 정리를 위한 함수 (만료된 세션 자동 삭제)
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS void AS $$
BEGIN
    DELETE FROM user_sessions WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- 일시 차단 해제를 위한 함수
CREATE OR REPLACE FUNCTION unblock_expired_users()
RETURNS void AS $$
BEGIN
    UPDATE users 
    SET is_blocked = false, 
        block_reason = NULL, 
        block_until = NULL
    WHERE is_blocked = true 
      AND block_until IS NOT NULL 
      AND block_until < NOW();
    
    DELETE FROM user_blocks 
    WHERE block_type = 'temporary' 
      AND block_until < NOW();
END;
$$ LANGUAGE plpgsql;

-- 주기적으로 실행될 수 있도록 cron job으로 설정하거나
-- 애플리케이션 레벨에서 주기적으로 호출

COMMENT ON TABLE users IS '사용자 계정 테이블';
COMMENT ON TABLE user_sessions IS '사용자 세션 및 JWT 토큰 관리';
COMMENT ON TABLE user_warnings IS '사용자 경고 이력';
COMMENT ON TABLE user_blocks IS '사용자 차단 이력';
COMMENT ON TABLE acl_rules IS 'ACL (접근 제어 목록) 규칙';

COMMENT ON COLUMN users.role IS '사용자 역할: user (일반), moderator (중재자), admin (관리자)';
COMMENT ON COLUMN users.is_blocked IS '차단 여부';
COMMENT ON COLUMN users.block_until IS '일시 차단 만료 시각 (NULL이면 영구 차단)';
COMMENT ON COLUMN users.warning_count IS '누적 경고 횟수';
COMMENT ON COLUMN users.edit_count IS '기여 횟수 (편집 수)';

COMMENT ON COLUMN acl_rules.allow IS 'true: 허용 규칙, false: 거부 규칙';
COMMENT ON COLUMN acl_rules.priority IS '규칙 우선순위 (높을수록 먼저 적용)';

