import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMenuItems } from "../../services/menuService";
import { useI18n } from "../../i18n";
import { cardClass, secondaryButton } from "./ui";

const storageKey = (id) => `smartcafe_setup_${id}`;

export function readSetup(id) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(id))) || {};
  } catch {
    return {};
  }
}

export function saveSetup(id, patch) {
  localStorage.setItem(storageKey(id), JSON.stringify({ ...readSetup(id), ...patch }));
}

// First steps of a new cafe. It hides once everything is done or when dismissed.
export default function Checklist({ cafe, isTrial, hasOrders }) {
  const { t } = useI18n();
  const id = cafe?.slug;
  const [hidden, setHidden] = useState(() => Boolean(readSetup(id).dismissed));
  const [itemCount, setItemCount] = useState(null);

  useEffect(() => {
    if (hidden) return;
    getMenuItems()
      .then((items) => setItemCount(Array.isArray(items) ? items.length : null))
      .catch(() => {});
  }, [hidden]);

  const setup = id ? readSetup(id) : {};
  const wanted = Boolean(id) && !hidden && itemCount !== null && (isTrial || itemCount === 0 || setup.started);
  const steps = [
    { key: "item", done: itemCount > 0, to: "/dashboard/menu" },
    { key: "brand", done: Boolean(cafe?.logo), to: "/dashboard/settings" },
    { key: "qr", done: Boolean(setup.printed), to: "/dashboard/qr" },
    { key: "order", done: hasOrders || Boolean(setup.ordered), to: "/dashboard/qr" },
  ];
  const done = steps.filter((s) => s.done).length;

  useEffect(() => {
    if (!wanted) return;
    saveSetup(id, { started: true, ...(hasOrders ? { ordered: true } : {}), ...(done === steps.length ? { dismissed: true } : {}) });
  }, [wanted, hasOrders, done, id, steps.length]);

  if (!wanted || done === steps.length) return null;

  return (
    <section aria-label={t("own.check.title")} className={`${cardClass} mb-5 !bg-sand`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-ink">{t("own.check.title")}</h2>
          <p className="text-xs text-muted">{t("own.check.progress", { done, total: steps.length })}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            saveSetup(id, { dismissed: true });
            setHidden(true);
          }}
          className={secondaryButton}
        >
          {t("own.check.dismiss")}
        </button>
      </div>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2">
        {steps.map((step, index) => (
          <li key={step.key}>
            <Link to={step.to} className="flex items-center gap-3 min-h-[52px] rounded-2xl bg-white border border-line px-3 text-sm font-semibold text-ink">
              <span
                className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold ${step.done ? "bg-live text-white" : "bg-cream text-ink"}`}
              >
                {step.done ? "✓" : index + 1}
              </span>
              <span className={step.done ? "line-through text-muted" : ""}>{t(`own.check.${step.key}`)}</span>
              <span className="sr-only">{t(step.done ? "own.check.done" : "own.check.todo")}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
