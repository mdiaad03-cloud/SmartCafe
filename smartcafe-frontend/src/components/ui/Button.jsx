function Button({ variant = "primary", children, className = "", ...props }) {
  if (variant === "dark") {
    return (
      <button className={`inline-flex items-center justify-center gap-2 rounded-full bg-ink text-white text-sm font-medium px-4 py-2 cursor-pointer transition hover:opacity-90 ${className}`} {...props}>
        {children}
      </button>
    );
  }
  if (variant === "icon") {
    return (
      <button className={`inline-flex items-center justify-center w-9 h-9 rounded-full bg-coral text-white font-bold cursor-pointer shadow-sm transition hover:scale-105 ${className}`} {...props}>
        {children}
      </button>
    );
  }
  return (
    <button className={`inline-flex items-center justify-center gap-2 rounded-full bg-coral text-white text-sm font-semibold px-5 py-3 cursor-pointer transition hover:opacity-95 ${className}`} {...props}>
      {children}
    </button>
  );
}
export default Button;
