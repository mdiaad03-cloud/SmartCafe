import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <main className="min-h-screen bg-cream text-ink flex items-center justify-center p-6">
        <div role="alert" className="w-full max-w-md rounded-[28px] border border-line bg-white p-6 text-center shadow-sm">
          <h1 className="font-display text-2xl font-extrabold text-ink">حصل خطأ غير متوقع</h1>
          <p className="mt-2 text-sm text-muted">جرّب تحمّل الصفحة من جديد.</p>
          <p lang="en" dir="ltr" className="mt-3 text-xs text-muted">Something went wrong. Please reload the page.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-full bg-coral px-6 text-sm font-bold text-white cursor-pointer"
          >
            إعادة تحميل الصفحة / Reload
          </button>
        </div>
      </main>
    );
  }
}
