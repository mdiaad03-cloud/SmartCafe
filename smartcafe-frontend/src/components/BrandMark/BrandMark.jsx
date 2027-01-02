// The cup logo, or the cafe's own logo when it has one.
function BrandMark({ logo }) {
  if (logo) {
    return <img src={logo} alt="" className="w-9 h-9 rounded-xl object-cover bg-white border border-line" />;
  }
  return (
    <span className="w-9 h-9 rounded-xl bg-coral flex items-center justify-center text-white">
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
        <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
        <line x1="6" y1="2" x2="6" y2="4" />
        <line x1="10" y1="2" x2="10" y2="4" />
        <line x1="14" y1="2" x2="14" y2="4" />
      </svg>
    </span>
  );
}

export default BrandMark;
