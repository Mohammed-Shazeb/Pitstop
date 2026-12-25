import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { error: string | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error: error.message || 'Unexpected interface error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#F5F5F0] px-6 py-16 text-[#141414]">
          <h1 className="text-[28px] font-semibold">PitStop hit a recoverable error.</h1>
          <p className="mt-3 max-w-[520px] text-[15px] text-[#656760]">{this.state.error}</p>
          <button
            type="button"
            className="mt-6 rounded-[8px] bg-[#111210] px-4 py-2 text-white"
            onClick={() => window.location.reload()}
          >
            Reload dashboard
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
