-- Full-text search support
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- GIN index for full-text search on title + body (simple config for Chinese compatibility)
CREATE INDEX IF NOT EXISTS idx_contents_search ON contents
  USING GIN (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(body, '') || ' ' || coalesce(extra->>'extractedText', '')));

-- Trigram index for fuzzy ILIKE fallback
CREATE INDEX IF NOT EXISTS idx_contents_title_trgm ON contents USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_contents_body_trgm ON contents USING GIN (body gin_trgm_ops);

-- Hotness update function
CREATE OR REPLACE FUNCTION update_hotness() RETURNS void AS $$
BEGIN
  UPDATE contents SET hotness = ROUND(
    (likes_count * 2 + comments_count * 3 + bookmarks_count * 5 + views_count * 0.5)
    * POW(0.95, GREATEST(0, EXTRACT(DAY FROM (now() - created_at))::int))
  );
END;
$$ LANGUAGE plpgsql;
