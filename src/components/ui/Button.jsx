export default function Button({ children, variant = 'primary', className = '', ...props }) {
  const base = 'px-4 py-3 min-h-12 rounded-none text-sm font-normal tracking-body transition-colors duration-200 disabled:opacity-50 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-[-2px]';
  const variants = {
    primary: 'bg-gold text-on-primary hover:bg-gold-hover active:bg-gold-pressed',
    secondary: 'bg-ink text-on-primary hover:bg-ink/90',
    tertiary: 'bg-canvas text-gold border border-gold hover:bg-s2',
    ghost: 'bg-transparent text-gold hover:bg-s2',
    danger: 'bg-red text-on-primary hover:bg-red/90',
  };
  return (
    <button className={`${base} ${variants[variant] || variants.primary} ${className}`} {...props}>
      {children}
    </button>
  );
}
