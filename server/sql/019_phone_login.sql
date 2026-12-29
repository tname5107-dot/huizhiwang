-- 019_phone_login: phone number login support
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS country_code VARCHAR(4) DEFAULT '+86';
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- partial unique index (NULL phones don't conflict)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users (phone, country_code) WHERE phone IS NOT NULL;
