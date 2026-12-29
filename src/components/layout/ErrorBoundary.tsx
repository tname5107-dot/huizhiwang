import { Component, type ReactNode, type ErrorInfo } from 'react'

interface Props {
  children: ReactNode
  onRetry?: () => void
}
interface State { error: Error | null }

function ErrorDisplay({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
      {/* Tech glow behind error card */}
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: '300px',
          height: '300px',
          background: 'var(--primary)',
          filter: 'blur(100px)',
          opacity: 0.06,
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      />

      <div className="text-center p-8 max-w-md relative z-[1]">
        {/* Decorative indicator */}
        <div className="mb-6 flex justify-center">
          <span className="tech-tag opacity-60">ERROR</span>
        </div>

        <h2 className="text-2xl font-bold mb-3 font-heading tracking-tight">
          出了点问题
        </h2>
        <p className="text-muted-foreground text-sm mb-2 leading-relaxed">
          页面渲染时意外中断
        </p>
        <p className="text-muted-foreground/85 text-xs mb-6 font-mono bg-secondary/30 rounded-md px-3 py-1.5 inline-block">
          {message || '发生了未知错误'}
        </p>

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => onRetry?.()}
            className="tech-btn-primary"
          >
            重试
          </button>
          <button
            onClick={() => window.location.href = '/'}
            className="tech-btn-outline"
          >
            返回首页
          </button>
        </div>

        <p className="text-muted-foreground/55 text-xs mt-8">
          请稍后重试 · 或联系我们
        </p>
      </div>
    </div>
  )
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo.componentStack)
    // Report to server (fire-and-forget)
    fetch('/api/errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack,
        url: window.location.href,
        timestamp: new Date().toISOString(),
      }),
    }).catch(() => {})
  }

  handleRetry = () => {
    this.setState({ error: null })
    this.props.onRetry?.()
  }

  render() {
    if (this.state.error) {
      return <ErrorDisplay message={this.state.error.message} onRetry={this.handleRetry} />
    }
    return this.props.children
  }
}
