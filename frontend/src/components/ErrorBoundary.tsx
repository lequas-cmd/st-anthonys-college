import React from 'react'

type Props = {
  children: React.ReactNode
  title?: string
}

type State = {
  error: Error | null
}

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Dashboard render error:', error, info)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="page-body">
        <div className="container-xl py-5">
          <div className="card">
            <div className="card-body py-4 text-center">
              <h1 className="h3 mb-2">{this.props.title ?? 'Something went wrong'}</h1>
              <p className="text-secondary mb-3">
                This section failed to render. The rest of the dashboard is still available.
              </p>
              <pre className="alert alert-danger text-start small mb-3 overflow-auto">
                {error.message || String(error)}
              </pre>
              <div className="d-flex gap-2 justify-content-center">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => this.setState({ error: null })}
                >
                  Try again
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => window.location.reload()}
                >
                  Reload page
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }
}