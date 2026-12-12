function Badge({ variant = "dark", children, className = "" }) {
  if (variant === "light") {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full bg-white border border-line text-ink text-xs font-medium px-3 py-1 ${className}`}>
        {children}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-ink text-white text-xs font-semibold px-3 py-1 ${className}`}>
      {children}
    </span>
  );
}
export default Badge;
