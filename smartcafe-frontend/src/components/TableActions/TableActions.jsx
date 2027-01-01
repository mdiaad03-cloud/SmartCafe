import { useEffect, useState } from "react";
import { callTable } from "../../services/guestService";
import { useCafe } from "../../context/cafe";
import { useI18n } from "../../i18n";

const COOLDOWN_MS = 60000;
const ICONS = {
  WAITER: ["M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9", "M10.3 21a1.94 1.94 0 0 0 3.4 0"],
  BILL: ["M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z", "M8 8h8", "M8 12h8", "M8 16h5"],
};

const storageKey = (token, type) => `smartcafe_call_${token}_${type}`;

// "Call waiter" and "Ask for the bill". A sent call stays off for a minute, across pages.
function TableActions({ sessionToken, className = "" }) {
  const { t, errorText } = useI18n();
  const { closed } = useCafe();
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const sentUntil = (type) => Number(sessionStorage.getItem(storageKey(sessionToken, type))) + COOLDOWN_MS;
  const nextEnd = Math.min(...["WAITER", "BILL"].map(sentUntil).filter((end) => end > now), Infinity);

  useEffect(() => {
    if (nextEnd === Infinity) {
      return;
    }
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, nextEnd - Date.now()));
    return () => clearTimeout(timer);
  }, [nextEnd]);

  if (!sessionToken) {
    return null;
  }

  async function handleCall(type) {
    setSending(type);
    setError(null);
    try {
      await callTable(type);
      sessionStorage.setItem(storageKey(sessionToken, type), String(Date.now()));
      setNow(Date.now());
    } catch (err) {
      setError({ raw: err?.response?.data?.error });
    } finally {
      setSending(null);
    }
  }

  return (
    <div role="group" aria-label={t("call.label")} className={className}>
      <div className="grid grid-cols-2 gap-2">
        {["WAITER", "BILL"].map((type) => {
          const sent = sentUntil(type) > now;
          return (
            <button
              key={type}
              type="button"
              onClick={() => handleCall(type)}
              disabled={sent || closed || sending === type}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-full border text-xs font-semibold px-3 cursor-pointer disabled:cursor-default ${sent ? "bg-mint border-mint text-ink" : "bg-white border-line text-ink disabled:opacity-50"}`}
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {ICONS[type].map((d) => (
                  <path key={d} d={d} />
                ))}
              </svg>
              <span aria-live="polite">{t(sent ? `call.sent.${type}` : `call.${type}`)}</span>
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="text-xs text-coral mt-1">
          {errorText(error.raw, "call.failed")}
        </p>
      )}
    </div>
  );
}

export default TableActions;
