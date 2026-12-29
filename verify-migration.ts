import { readFileSync } from 'fs';
import { pool } from './server/src/db/pool.js';

const sql = readFileSync('./server/sql/024_column_support.sql', 'utf8');
console.log('Running:', sql);
try {
  await pool.query(sql);
  console.log('Migration applied successfully');
  const r = await pool.query("INSERT INTO contents (content_type, title, body, author_id) VALUES ('column', 'test2', 'test', (SELECT id FROM users LIMIT 1)) RETURNING id");
  console.log('Insert OK, id:', r.rows[0].id);
  await pool.query("DELETE FROM contents WHERE title = 'test2'");
  console.log('Cleanup done');
} catch (e: any) {
  console.error('FAIL:', e.message);
  process.exit(1);
} finally {
  await pool.end();
}
