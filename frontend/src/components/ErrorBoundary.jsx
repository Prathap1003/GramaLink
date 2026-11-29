import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('GramaLink ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            maxWidth: '560px',
            margin: '64px auto',
            padding: '28px',
            background: '#FFFFFF',
            border: '1px solid #E5E1D8',
            borderRadius: '14px',
            color: '#182230',
          }}
          role="alert"
        >
          <h2 style={{ margin: '0 0 10px', fontSize: '1.35rem' }}>
            Something went wrong
          </h2>
          <p style={{ margin: '0 0 18px', color: '#4B5563', fontSize: '0.95rem' }}>
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
              if (typeof window !== 'undefined') window.location.reload();
            }}
          >
            Reload GramaLink
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
