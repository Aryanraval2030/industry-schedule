import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export const NotFoundPage = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
    <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">404</p>
    <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Page not found</h1>
    <p className="mt-2 max-w-md text-sm text-slate-600">
      The page or meeting link you are looking for does not exist or may have moved.
    </p>
    <Link
      to="/"
      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
    >
      <Home className="h-4 w-4" />
      Back to Home
    </Link>
  </div>
);

export default NotFoundPage;
