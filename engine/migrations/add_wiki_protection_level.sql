-- Migration: Add protection_level column to wiki_pages table
-- Date: 2025-10-15
-- Description: Adds a protection_level column to support three-tier access control

-- Add protection_level column with default value 'authenticated'
ALTER TABLE wiki_pages 
ADD COLUMN IF NOT EXISTS protection_level VARCHAR(20) DEFAULT 'authenticated';

-- Add check constraint to ensure valid protection levels (PostgreSQL doesn't support IF NOT EXISTS)
-- First, drop if exists, then create
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'check_protection_level'
    ) THEN
        ALTER TABLE wiki_pages 
        ADD CONSTRAINT check_protection_level 
        CHECK (protection_level IN ('protected', 'authenticated', 'open'));
    END IF;
END $$;

-- Update existing records: 
-- If is_protected = true, set to 'protected'
-- If is_protected = false, set to 'authenticated'
UPDATE wiki_pages 
SET protection_level = CASE 
    WHEN is_protected = true THEN 'protected'
    ELSE 'authenticated'
END
WHERE protection_level IS NULL OR protection_level = '';

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_wiki_pages_protection_level 
ON wiki_pages(protection_level);

-- Add comment to column
COMMENT ON COLUMN wiki_pages.protection_level IS 
'Protection level: protected (admin/moderator only), authenticated (logged-in users), open (anyone)';

