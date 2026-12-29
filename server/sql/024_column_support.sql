-- 024_column_support: Add 'column' content_type support
ALTER TABLE contents DROP CONSTRAINT IF EXISTS contents_content_type_check;
ALTER TABLE contents ADD CONSTRAINT contents_content_type_check
    CHECK (content_type IN ('knowledge', 'community', 'collaboration', 'news', 'column'));
