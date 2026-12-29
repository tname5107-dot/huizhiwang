import pg from 'pg'
import tls from 'node:tls'
import { DATABASE_URL } from '../config.js'

const { Pool } = pg

const isNeon = DATABASE_URL.includes('neon.tech')
const useSSL = isNeon || DATABASE_URL.includes('sslmode=require')

const parsedUrl = new URL(DATABASE_URL)

/**
 * Neon 支持在 5432 端口直接 TLS 握手（无需 Postgres 的 SSLRequest 协商）。
 * 本机网络链路上的中间设备会掐断「SSLRequest → 升级 TLS」这条路径
 * （表现为 TLS 握手成功、发启动包后一直无响应直到超时），
 * 所以对 Neon 直接用 TLS socket，跳过协商。
 */
function directTlsStream() {
  const host = parsedUrl.hostname
  const port = Number(parsedUrl.port || 5432)
  const socket = tls.connect({
    host,
    port,
    servername: host,
    rejectUnauthorized: false,
    timeout: 15000,
  })
  // pg 会对 stream 调 .connect(port, host)，这里 socket 已经连上了，忽略即可
  ;(socket as any).connect = () => socket
  return socket
}

const useDirectTls = isNeon && process.env.NEON_DIRECT_TLS !== '0'

// 注意：不能同时传 connectionString —— 它里面的 sslmode=require 会在
// ConnectionParameters 合并时把 ssl:false 覆盖回去，导致又走 SSLRequest。

export const pool = new Pool({
  host: parsedUrl.hostname,
  port: Number(parsedUrl.port || 5432),
  user: decodeURIComponent(parsedUrl.username),
  password: decodeURIComponent(parsedUrl.password),
  database: decodeURIComponent(parsedUrl.pathname.replace(/^\//, '')),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
  ssl: useDirectTls ? false : useSSL ? { rejectUnauthorized: false } : false,
  ...(useDirectTls ? { stream: directTlsStream } : {}),
  // 用连接参数固定编码，避免在 connect 钩子里再发一条 SET 查询（会与首个业务查询并发，
  // 连接被云端断开时还会触发未监听的 client 'error' 事件把进程带崩）
  options: '-c client_encoding=UTF8',
} as pg.PoolConfig)

pool.on('connect', (client) => {
  // 关键：给每个 client 挂 error 监听。Neon 挂起/恢复时连接会被服务端直接断开，
  // 没有监听器的 Client 会抛 'error' 事件 → unhandled → 整个 Node 进程退出。
  client.on('error', (err) => {
    console.warn('[db] client connection error (ignored, pool will reconnect):', err.message)
  })
})

pool.on('error', (err) => {
  console.error('Unexpected pool error:', err.message)
  if ((err as any).code === 'ECONNRESET' || (err as any).code === 'ETIMEDOUT') {
    console.warn('Connection lost, pool will auto-reconnect on next query')
  }
})

// Keepalive: prevent Neon from suspending after 5 min idle
const KEEPALIVE_INTERVAL = 4 * 60 * 1000 // 4 minutes
const keepaliveTimer = setInterval(async () => {
  try {
    const client = await pool.connect()
    await client.query('SELECT 1')
    client.release()
  } catch {
    // Keepalive fails silently, next real query will trigger retry
  }
}, KEEPALIVE_INTERVAL)

// Prevent the timer from blocking process exit
if (keepaliveTimer && typeof keepaliveTimer === 'object' && 'unref' in keepaliveTimer) {
  keepaliveTimer.unref()
}

// Transient error codes that should trigger a retry
const RETRYABLE_CODES = new Set([
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08000', // connection_exception
  '08003', // connection_does_not_exist
  '08006', // connection_failure
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08004', // sqlserver_rejected_establishment_of_sqlconnection
  '53300', // too_many_connections
  'ECONNRESET',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'EPIPE',
])

function isRetryable(err: any): boolean {
  if (RETRYABLE_CODES.has(err.code)) return true
  // Neon-specific: connection terminated during suspend/resume
  if (err.message && (
    err.message.includes('Connection terminated unexpectedly') ||
    err.message.includes('terminating connection') ||
    err.message.includes('Connection reset') ||
    err.message.includes('read ECONNRESET') ||
    err.message.includes('connect ETIMEDOUT')
  )) return true
  return false
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Execute a query with automatic retry on transient connection errors.
 * Use this for critical queries (writes, auth). For read-only queries where
 * a retry is acceptable, use pool.query directly.
 */
export async function retryQuery(
  text: string,
  params?: any[],
  maxRetries = 3,
  baseDelay = 200,
): Promise<pg.QueryResult<any>> {
  let lastErr: any
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await pool.query(text, params)
    } catch (err: any) {
      lastErr = err
      if (!isRetryable(err) || attempt === maxRetries - 1) throw err
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 100
      console.warn(
        `DB query retry ${attempt + 1}/${maxRetries} (${err.code || err.message}). Retrying in ${Math.round(delay)}ms...`
      )
      await sleep(delay)
    }
  }
  throw lastErr
}

// Graceful shutdown helper
export async function closePool() {
  clearInterval(keepaliveTimer)
  await pool.end()
}
