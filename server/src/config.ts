import 'dotenv/config'

export const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001
const dbUrl = process.env.DATABASE_URL
if (!dbUrl) {
  console.error('FATAL: DATABASE_URL environment variable is not set. Refusing to start.')
  process.exit(1)
}
export const DATABASE_URL: string = dbUrl
const rawSecret = process.env.JWT_SECRET
if (!rawSecret) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.')
  process.exit(1)
}
export const JWT_SECRET: string = rawSecret
export const JWT_EXPIRES_IN = '7d'
