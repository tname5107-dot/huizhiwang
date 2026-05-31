import { Component, type ReactNode } from 'react'

interface Props { children: ReactNode }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">页面出错了</h2>
            <p className="text-muted-foreground text-sm mb-4">
              {this.state.error.message || '发生了未知错误'}
            </p>
            <button
              onClick={() => { this.setState({ error: null }); window.location.href = '/' }}
              className="px-4 py-2 bg-primary text-white rounded-md text-sm"
            >
              返回首页
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
