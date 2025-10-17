-- Nyase Note 데이터베이스 스키마
-- PostgreSQL 데이터베이스: blogs

-- 기존 테이블 삭제 (순서 중요: 외래 키 참조 고려)
DROP TABLE IF EXISTS wiki_history CASCADE;
DROP TABLE IF EXISTS wiki_pages CASCADE;
DROP TABLE IF EXISTS blog_posts CASCADE;

-- 블로그 포스트 테이블
CREATE TABLE blog_posts (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    author VARCHAR(100) NOT NULL,
    category VARCHAR(100),
    tags JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    view_count INTEGER DEFAULT 0,
    is_published BOOLEAN DEFAULT false
);

-- 위키 페이지 테이블
CREATE TABLE wiki_pages (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    content TEXT NOT NULL,
    editor VARCHAR(100) NOT NULL,
    version INTEGER DEFAULT 1,
    parent_id INTEGER REFERENCES wiki_pages(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    view_count INTEGER DEFAULT 0,
    is_protected BOOLEAN DEFAULT false,
    tags JSONB DEFAULT '[]'
);

-- 위키 히스토리 테이블
CREATE TABLE wiki_history (
    id SERIAL PRIMARY KEY,
    wiki_id INTEGER REFERENCES wiki_pages(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    content TEXT NOT NULL,
    editor VARCHAR(100) NOT NULL,
    comment TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 인덱스 생성
CREATE INDEX idx_blog_posts_created_at ON blog_posts(created_at DESC);
CREATE INDEX idx_blog_posts_category ON blog_posts(category);
CREATE INDEX idx_blog_posts_author ON blog_posts(author);
CREATE INDEX idx_blog_posts_published ON blog_posts(is_published);

CREATE INDEX idx_wiki_pages_slug ON wiki_pages(slug);
CREATE INDEX idx_wiki_pages_updated_at ON wiki_pages(updated_at DESC);
CREATE INDEX idx_wiki_pages_parent_id ON wiki_pages(parent_id);

CREATE INDEX idx_wiki_history_wiki_id ON wiki_history(wiki_id);
CREATE INDEX idx_wiki_history_version ON wiki_history(version);

-- 전문 검색을 위한 GIN 인덱스
CREATE INDEX idx_blog_posts_content_gin ON blog_posts USING gin(to_tsvector('english', content));
CREATE INDEX idx_wiki_pages_content_gin ON wiki_pages USING gin(to_tsvector('english', content));

-- 샘플 데이터 삽입
INSERT INTO blog_posts (title, content, author, category, tags, is_published) VALUES
('환영합니다, Nyase Note!', '# Nyase Note에 오신 것을 환영합니다\n\n이것은 블로그와 위키 기능을 결합한 새로운 형태의 노트 플랫폼입니다.', 'admin', '공지', '["welcome", "announcement"]', true),
('첫 번째 블로그 포스트', '## 블로그 기능\n\n마크다운을 지원하며, 미디어위키 스타일의 문법도 사용할 수 있습니다.', 'admin', '튜토리얼', '["tutorial", "markdown"]', true);

INSERT INTO wiki_pages (title, slug, content, editor, tags) VALUES
('메인 페이지', 'main-page', '# Nyase Note Wiki\n\n위키 문서 작성을 시작하세요!\n\n## 특징\n- 버전 관리\n- 히스토리 추적\n- 태그 시스템', 'admin', '["main", "documentation"]'),
('시작하기', 'getting-started', '# 시작하기\n\n이 위키는 미디어위키와 오픈나무 스타일을 결합했습니다.\n\n## 문법\n- [[링크]]: 내부 링크\n- **굵게**: 강조\n- `코드`: 인라인 코드', 'admin', '["tutorial", "guide"]');

-- 위키 히스토리 초기 데이터
INSERT INTO wiki_history (wiki_id, version, content, editor, comment)
SELECT id, 1, content, editor, 'Initial version'
FROM wiki_pages;

