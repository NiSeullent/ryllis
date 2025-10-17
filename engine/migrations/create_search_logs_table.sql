-- Migration: Create search_logs table for tracking search queries
-- Date: 2025-10-15
-- Description: Creates a table to log search queries and track popular search terms

-- Create search_logs table
CREATE TABLE IF NOT EXISTS search_logs (
    id SERIAL PRIMARY KEY,
    query VARCHAR(500) NOT NULL,
    user_id INTEGER,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_search_logs_query ON search_logs(query);
CREATE INDEX IF NOT EXISTS idx_search_logs_created_at ON search_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_search_logs_query_created ON search_logs(query, created_at DESC);

-- Add comment
COMMENT ON TABLE search_logs IS 'Logs all search queries for analytics and trending searches';
COMMENT ON COLUMN search_logs.query IS 'Search query string';
COMMENT ON COLUMN search_logs.user_id IS 'User ID if logged in, NULL for anonymous';
COMMENT ON COLUMN search_logs.ip_address IS 'IP address of the searcher';

-- Optional: Create a view for popular searches
CREATE OR REPLACE VIEW popular_searches AS
SELECT 
    query,
    COUNT(*) as search_count,
    MAX(created_at) as last_searched_at
FROM search_logs
WHERE created_at >= NOW() - INTERVAL '7 days'  -- Last 7 days
GROUP BY query
HAVING COUNT(*) >= 10  -- At least 10 searches
ORDER BY search_count DESC, last_searched_at DESC
LIMIT 20;

COMMENT ON VIEW popular_searches IS 'Top 20 search queries from the last 7 days with at least 10 searches';

