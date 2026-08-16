export default function EmptyState({ title, body, action }) {
  return (
    <div className="border border-border bg-canvas px-6 py-10">
      <h2 className="font-display text-[32px] leading-[1.25] text-fg mb-2">{title}</h2>
      {body && <p className="text-muted text-base max-w-[65ch] mb-6">{body}</p>}
      {action}
    </div>
  );
}
