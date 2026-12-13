const STEPS = [
  { key: "PENDING", label: "Order received", hint: "Sent to the bar" },
  { key: "PREPARING", label: "Being prepared", hint: "Your barista is on it" },
  { key: "READY", label: "Ready", hint: "Pick it up at the bar" },
];

function OrderTracker({ status = "PENDING" }) {
  const found = STEPS.findIndex((step) => step.key === status);
  const current = found === -1 ? 0 : found;

  return (
    <div>
      <ol aria-label="Order progress" className="flex items-start justify-between gap-2">
        {STEPS.map((step, index) => {
          const state = index < current ? "done" : index === current ? "current" : "upcoming";
          const circle =
            state === "upcoming"
              ? "bg-white border-line text-muted"
              : state === "current"
                ? "bg-coral border-coral text-white"
                : "bg-ink border-ink text-white";

          return (
            <li
              key={step.key}
              data-state={state}
              aria-current={state === "current" ? "step" : undefined}
              className="flex-1 flex flex-col items-center text-center gap-1.5"
            >
              <span className={`w-9 h-9 rounded-full border-2 flex items-center justify-center text-sm font-bold ${circle}`}>
                {state === "done" ? "✓" : index + 1}
              </span>
              <span className={`text-xs font-semibold ${state === "upcoming" ? "text-muted" : "text-ink"}`}>{step.label}</span>
            </li>
          );
        })}
      </ol>

      <p role="status" className="mt-4 text-center text-sm text-muted">
        {STEPS[current].hint}
        {status === "READY" ? " — enjoy!" : ""}
      </p>
    </div>
  );
}

export default OrderTracker;
