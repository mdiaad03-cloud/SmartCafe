const button =
  "inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full border border-line bg-white text-lg font-bold text-ink cursor-pointer disabled:opacity-40 disabled:cursor-default";

function QuantityStepper({ value, onChange, lessLabel, moreLabel, max = 50 }) {
  return (
    <div className="inline-flex items-center gap-1" dir="ltr">
      <button type="button" className={button} aria-label={lessLabel} disabled={value <= 1} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className="min-w-6 text-center text-sm font-bold text-ink">{value}</span>
      <button type="button" className={button} aria-label={moreLabel} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

export default QuantityStepper;
