-- ACL 규칙 테이블 생성
CREATE TABLE IF NOT EXISTS acl_rules (
    id SERIAL PRIMARY KEY,
    resource_type VARCHAR(50) NOT NULL,      -- wiki, blog, comment, *
    resource_pattern VARCHAR(255) NOT NULL,  -- /wiki/*, /blog/admin/*, *
    action VARCHAR(50) NOT NULL,             -- read, edit, delete, create, *
    role VARCHAR(50),                        -- user, moderator, admin, or empty
    username VARCHAR(100),                   -- specific user, or empty
    allow BOOLEAN NOT NULL DEFAULT true,     -- true: allow, false: deny
    priority INTEGER NOT NULL DEFAULT 0,     -- higher = applied first
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- 인덱스 생성 (성능 향상)
CREATE INDEX IF NOT EXISTS idx_acl_resource ON acl_rules(resource_type, resource_pattern);
CREATE INDEX IF NOT EXISTS idx_acl_action ON acl_rules(action);
CREATE INDEX IF NOT EXISTS idx_acl_priority ON acl_rules(priority DESC);

-- 기본 ACL 규칙 삽입
INSERT INTO acl_rules (resource_type, resource_pattern, action, role, username, allow, priority) VALUES
    -- 관리자는 모든 작업 가능
    ('*', '*', '*', 'admin', '', true, 100),
    
    -- 모더레이터는 대부분의 작업 가능
    ('wiki', '*', 'edit', 'moderator', '', true, 90),
    ('wiki', '*', 'delete', 'moderator', '', true, 90),
    ('blog', '*', 'edit', 'moderator', '', true, 90),
    ('blog', '*', 'delete', 'moderator', '', true, 90),
    
    -- 일반 사용자는 읽기와 생성만 가능
    ('*', '*', 'read', 'user', '', true, 50),
    ('wiki', '*', 'create', 'user', '', true, 50),
    ('wiki', '*', 'edit', 'user', '', true, 50),
    ('blog', '*', 'create', 'user', '', true, 50),
    
    -- 게스트(비로그인)는 읽기만 가능
    ('*', '*', 'read', '', '', true, 10)
ON CONFLICT DO NOTHING;

