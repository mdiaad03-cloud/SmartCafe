import { Link } from "react-router-dom";

function NotFoundPage() {
  return (
    <div className="container py-20 text-center">
      <p className="text-6xl mb-4" aria-hidden="true">☕</p>
      <h1 className="font-display text-3xl font-extrabold text-ink mb-2">Page not found</h1>
      <p className="text-sm text-muted mb-6">This page doesn't exist, or the link has expired.</p>
      <Link
        to="/"
        className="inline-flex items-center justify-center min-h-[44px] rounded-full bg-coral text-white text-sm font-semibold px-5"
      >
        Back to menu
      </Link>
    </div>
  );
}

export default NotFoundPage;
