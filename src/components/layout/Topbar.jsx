export default function Topbar({ title, children }) {
  return (
    <header className="sticky top-0 z-[20] bg-canvas border-b border-border h-12 px-6 flex items-center justify-between">
      <h1 className="text-sm text-fg">{title}</h1>
      {children && <div className="flex items-center gap-4">{children}</div>}
    </header>
  );
}
