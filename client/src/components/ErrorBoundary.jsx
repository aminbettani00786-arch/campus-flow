import { Component } from 'react';
import { ShieldAlert } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-6 text-[#0F172A]">
          <div className="max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-[#B91C1C]">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="font-heading text-xl font-bold text-[#0F172A]">Something went wrong</h1>
            </div>
            <p className="mt-3 text-sm text-[#475569]">
              {this.state.message || 'The page encountered a rendering error.'}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-[#12355B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0E2A48]"
            >
              Return to CampusFlow Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
