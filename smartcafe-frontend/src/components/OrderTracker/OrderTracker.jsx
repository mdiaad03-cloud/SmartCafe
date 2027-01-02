import { useI18n } from "../../i18n";
const STEPS = [
  { key: "PENDING", label: "tracker.received", hint: "tracker.receivedHint" },
  { key: "PREPARING", label: "tracker.preparing", hint: "tracker.preparingHint" },
  { key: "READY", label: "tracker.ready", hint: "tracker.readyHint" },
];

function OrderTracker({ status = "PENDING" }) {
  const { t } = useI18n();
  const found = STEPS.findIndex((step) => step.key === status);
  const delivered = status === "DELIVERED";
  const current = delivered ? STEPS.length - 1 : found === -1 ? 0 : found;

  return (
    <div>
      <ol aria-label={t("tracker.progress")} className="flex items-start justify-between gap-2">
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
              <span className={`text-xs font-semibold ${state === "upcoming" ? "text-muted" : "text-ink"}`}>{t(step.label)}</span>
            </li>
          );
        })}
      </ol>

      <p role="status" className="mt-4 text-center text-sm text-muted">
        {t(delivered ? "tracker.delivered" : STEPS[current].hint)}
        {status === "READY" || delivered ? t("tracker.enjoy") : ""}
      </p>
    </div>
  );
}

export default OrderTracker;
