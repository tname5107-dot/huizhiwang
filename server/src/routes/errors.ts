import { Router } from 'express'

export const errorsRouter = Router()

// Client-side error reporting endpoint
errorsRouter.post('/', (req, res) => {
  const { message, stack, componentStack, url, timestamp } = req.body

  console.error('[Client Error]', JSON.stringify({
    message: message || 'unknown',
    stack: (stack || '').split('\n').slice(0, 5).join('\n'),
    componentStack: (componentStack || '').split('\n').slice(0, 5).join('\n'),
    url: url || 'unknown',
    timestamp: timestamp || new Date().toISOString(),
  }))

  res.json({ ok: true })
})
