-- Nyase Note 데이터베이스 리셋
-- 기존 테이블을 모두 삭제하고 새로 생성합니다

-- 기존 테이블 삭제 (순서 중요: 외래 키 참조 고려)
DROP TABLE IF EXISTS wiki_history CASCADE;
DROP TABLE IF EXISTS wiki_pages CASCADE;
DROP TABLE IF EXISTS blog_posts CASCADE;

-- 나머지는 db_schema.sql 참조
\i /srv/anemone/db_schema.sql

