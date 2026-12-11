import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('AURA ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F3ED] text-[#172C28] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#172C28]/15 bg-white/70 p-8">
            <div className="flex items-center gap-3 text-[#B63D3D] mb-4">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span className="text-sm font-semibold">Application Boundary Alert</span>
            </div>
            <h1 className="font-display text-3xl text-[#172C28] mb-3">
              Something interrupted this view.
            </h1>
            <p className="text-sm text-[#4A5D59] leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" />
              Return to AURA Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
