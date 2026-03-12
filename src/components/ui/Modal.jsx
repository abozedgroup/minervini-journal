export default function Modal({ open, onClose, title, children, size = 'md', hideClose = false }) {
  if (!open) return null;
  const sizeClass = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-sm' : 'max-w-md';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="absolute inset-0 bg-black/60" onClick={hideClose ? undefined : onClose} aria-hidden />
      <div className={`relative bg-s1 border border-border rounded-xl shadow-xl ${sizeClass} w-full p-6 my-8`} onClick={(e) => e.stopPropagation()}>
        {title && <h2 className="font-display text-gold text-lg mb-4">{title}</h2>}
        {children}
      </div>
    </div>
  );
}
