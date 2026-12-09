import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * React Error Boundary providing graceful recovery for runtime UI errors.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="m-6 flex flex-col items-center justify-center gap-4 rounded-2xl border border-red-500/50 bg-slate-900/90 p-8 text-center shadow-2xl"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/40 bg-red-950/80 text-red-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">
              Workspace Panel Recovery
            </h2>
            <p className="mt-1 max-w-md text-sm text-slate-300">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow transition hover:bg-blue-500"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Restore View</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
