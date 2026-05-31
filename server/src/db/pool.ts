import pg from 'pg'
import { DATABASE_URL } from '../config.js'

const { Pool } = pg

const isNeon = DATABASE_URL.includes('neon.tech')
const useSSL = isNeon || DATABASE_URL.includes('sslmode=require')

export const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  ssl: useSSL ? { rejectUnauthorized: false } : false,
})

pool.on('connect', async (client) => {
  await client.query("SET client_encoding TO 'UTF8'").catch(() => {})
})

pool.on('error', (err) => {
  console.error('Unexpected pool error:', err)
})
