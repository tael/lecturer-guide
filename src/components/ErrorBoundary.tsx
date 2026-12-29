import { Component, type ReactNode } from 'react'
import { ErrorScreen } from './ErrorScreen'

/** 안쪽 화면을 그리다 오류가 나면 빈 화면 대신 안내를 보인다 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e : new Error(String(e)) }
  }
  // 누른 버튼이 사라지므로 초점을 본문으로 옮긴다
  retry = () => this.setState({ error: undefined }, () => { if (!this.state.error) document.querySelector('main')?.focus() })
  render() {
    return this.state.error ? <ErrorScreen error={this.state.error} onRetry={this.retry} /> : this.props.children
  }
}
