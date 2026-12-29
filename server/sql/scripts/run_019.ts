import 'dotenv/config'
import { pool } from '../../src/db/pool.js'

async function run() {
  const sql = `
    ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS country_code VARCHAR(4) DEFAULT '+86';
    ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users (phone, country_code) WHERE phone IS NOT NULL;
  `
  console.log('Running 019_phone_login migration...')
  await pool.query(sql)
  console.log('Migration complete.')

  // Verify
  const { rows } = await pool.query(`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_name = 'users' AND column_name IN ('phone', 'country_code', 'password_hash')
  `)
  console.log('Verification:', rows)
  await pool.end()
}

run().catch(err => { console.error(err); process.exit(1) })
