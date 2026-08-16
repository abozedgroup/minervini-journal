import { useEffect } from 'react';

export default function Modal({ open, onClose, title, children, size = 'md', hideClose = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !hideClose) onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, hideClose, onClose]);

  if (!open) return null;
  const sizeClass = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-sm' : 'max-w-md';
  return (
    <div className="fixed inset-0 z-[50] flex items-center justify-center p-4 overflow-y-auto">
      <div className="absolute inset-0 bg-ink/50" onClick={hideClose ? undefined : onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        className={`relative bg-canvas border border-border rounded-none ${sizeClass} w-full p-6 pb-8 my-8`}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || !hideClose) && (
          <div className="flex items-start justify-between gap-4 mb-4">
            {title ? (
              <h2 id="modal-title" className="font-display text-fg text-2xl">{title}</h2>
            ) : (
              <span />
            )}
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-12 min-w-12 text-muted hover:text-fg text-sm"
                aria-label="إغلاق"
              >
                إغلاق
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
