-- Add 'deleted' status to contents table
ALTER TABLE contents DROP CONSTRAINT IF EXISTS contents_status_check;
ALTER TABLE contents ADD CONSTRAINT contents_status_check
  CHECK (status IN ('pending','published','flagged','withdrawn','rejected','appealing','claimed','completed','hidden','deleted'));
