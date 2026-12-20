import React from 'react';
import { Link } from 'react-router-dom';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error) {
    console.error('[FoodBridge UI Error]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="section page detail">
          <div className="empty">
            <strong>Something went wrong</strong>
            <p>{this.state.message}</p>
            <div className="actions">
              <button
                type="button"
                className="btn small"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
              <Link
                to="/"
                className="btn secondary small"
                onClick={() => this.setState({ hasError: false, message: '' })}
              >
                Go home
              </Link>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
