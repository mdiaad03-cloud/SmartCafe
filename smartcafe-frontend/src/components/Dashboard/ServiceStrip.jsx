import { useState } from "react";
import { finishServiceRequest } from "../../services/serviceRequestService";
import { useI18n } from "../../i18n";
import { ErrorNote } from "./ui";
import { minutesSince } from "./format";

export default function ServiceStrip({ requests, ringing, onSilence, onDone }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);

  async function finish(id) {
    setBusy(id);
    setFailed(false);
    try {
      await finishServiceRequest(id);
      onDone(id);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  if (requests.length === 0) return null;

  return (
    <section aria-label={t("own.alerts.title")} className="mb-4 rounded-2xl bg-ink p-3 text-white">
      <ErrorNote>{failed && t("own.alerts.doneError")}</ErrorNote>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h2 className="font-display font-extrabold">{t("own.alerts.title")} ({requests.length})</h2>
        {ringing.length > 0 && (
          <button type="button" onClick={onSilence} className="min-h-[44px] rounded-full border border-white/40 px-4 text-xs font-semibold cursor-pointer">
            {t("own.alerts.ack")}
          </button>
        )}
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {requests.map((request) => (
          <li key={request.id} className="flex items-center justify-between gap-2 rounded-xl bg-brand text-ink px-3 py-2">
            <div>
              <p className="text-base font-extrabold">{t(`own.alerts.${request.type}`, { n: request.tableNumber })}</p>
              <p className="text-xs">{t("own.orders.waiting", { n: minutesSince(request.createdAt) })}</p>
            </div>
            <button
              type="button"
              onClick={() => finish(request.id)}
              disabled={busy === request.id}
              className="shrink-0 min-h-[44px] min-w-[64px] rounded-full bg-ink text-white text-sm font-bold px-4 cursor-pointer disabled:opacity-60"
            >
              {t("own.alerts.done")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
