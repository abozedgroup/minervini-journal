import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-[20] bg-canvas border-b border-border h-12 px-6 flex items-center">
        <h1 className="text-sm text-fg">غير موجود</h1>
      </header>
      <div className="p-6">
        <p className="text-sm text-muted mb-2">404</p>
        <h2 className="font-display text-[42px] leading-[1.2] text-fg mb-3">
          الصفحة غير موجودة
        </h2>
        <p className="text-muted text-lg mb-8 max-w-[65ch]">
          هذا المسار ليس جزءاً من الدفتر. ارجع إلى لوحة التحكم أو قائمة المراقبة.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/dashboard" className="carbon-btn inline-flex items-center">
            لوحة التحكم
          </Link>
          <Link to="/watchlist" className="px-4 py-3 min-h-12 text-sm text-gold border border-gold hover:bg-s2 inline-flex items-center">
            قائمة المراقبة
          </Link>
        </div>
      </div>
    </div>
  );
}
