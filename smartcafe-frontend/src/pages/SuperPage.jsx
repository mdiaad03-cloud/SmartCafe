import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cardClass, ConfirmDialog, ErrorNote, inputClass, Modal, PageHead, primaryButton, secondaryButton, TextField } from "../components/Dashboard/ui";
import { errorKey } from "../components/Dashboard/errors";
import { formatMoney, waLink } from "../components/Dashboard/format";
import { METHODS } from "../components/Dashboard/OrderDialogs";
import { getCafes, getOverview, getPayments, recordPayment, updateCafe } from "../services/adminService";
import { logout } from "../services/authService";
import { dayMonthYear } from "../utils/date";
import { autoDir } from "../utils/dir";
import { useI18n } from "../i18n";

export const MRR_GOAL = 20000;
export const PLAN_PRICE = { BASIC: 299, PRO: 599 };
const SEARCH_DELAY = 300;

export function cafeState(cafe) {
  if (cafe.status === "SUSPENDED") return "SUSPENDED";
  if (!cafe.active) return "EXPIRED";
  return cafe.trial ? "TRIAL" : "ACTIVE";
}

const STATE_STYLE = { ACTIVE: "bg-mint", TRIAL: "bg-lavender", EXPIRED: "bg-peach", SUSPENDED: "bg-pink" };

const shortDate = (value) => dayMonthYear(String(value || "").slice(0, 10));

function PaymentDialog({ cafe, onClose, onSaved }) {
  const { t } = useI18n();
  const price = PLAN_PRICE[cafe.plan] || PLAN_PRICE.BASIC;
  const [months, setMonths] = useState("1");
  const [amount, setAmount] = useState(String(price));
  const [method, setMethod] = useState("CASH");
  const [note, setNote] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  function changeMonths(value) {
    setMonths(value);
    if (Number(value) > 0) setAmount(String(Number(value) * price));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const count = Number(months);
    const paid = Number(amount);
    if (!Number.isInteger(count) || count < 1 || count > 12 || !(paid >= 0) || amount.trim() === "") {
      setError("own.super.badPayment");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await recordPayment(cafe.id, { months: count, amount: paid, method, note: note.trim() });
      onSaved();
    } catch (err) {
      setError(errorKey(err, "own.super.actionError"));
      setSaving(false);
    }
  }

  return (
    <Modal title={t("own.super.recordName", { name: cafe.nameAr || cafe.name })} onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label={t("own.super.months")} type="number" inputMode="numeric" min="1" max="12" value={months} onChange={(e) => changeMonths(e.target.value)} />
        <TextField label={t("own.super.amount")} dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <label className="block text-xs font-semibold text-ink">
          {t("own.super.method")}
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={`${inputClass} mt-1 font-normal`}>
            {METHODS.map((value) => (
              <option key={value} value={value}>{t(`own.method.${value}`)}</option>
            ))}
          </select>
        </label>
        <TextField label={t("own.super.note")} value={note} dir={autoDir(note)} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        <ErrorNote>{error && t(error)}</ErrorNote>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButton}>{t("own.cancelBtn")}</button>
          <button type="submit" disabled={saving} className={primaryButton}>{t(saving ? "own.saving" : "own.super.record")}</button>
        </div>
      </form>
    </Modal>
  );
}

function HistoryDialog({ cafe, onClose }) {
  const { t } = useI18n();
  const [payments, setPayments] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getPayments(cafe.id, controller.signal)
      .then((list) => setPayments(Array.isArray(list) ? list : []))
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [cafe.id]);

  return (
    <Modal title={t("own.super.historyName", { name: cafe.nameAr || cafe.name })} onClose={onClose}>
      <ErrorNote>{failed && t("own.super.loadError")}</ErrorNote>
      {!payments && !failed && <p className="text-sm text-muted">{t("own.loading")}</p>}
      {payments?.length === 0 && <p className="text-sm text-muted">{t("own.super.noPayments")}</p>}
      <ul>
        {payments?.map((p, i) => (
          <li key={p.id ?? i} className="flex justify-between gap-3 border-b border-dashed border-line py-2 text-sm text-ink">
            <div>
              <p className="font-semibold">{t("own.super.paymentRow", { months: p.months, method: t(`own.method.${p.method}`) })}</p>
              <p className="text-xs text-muted">
                <bdi dir="ltr">{shortDate(p.createdAt || p.paidAt || p.date)}</bdi>
                {p.note && <> · <bdi>{p.note}</bdi></>}
              </p>
            </div>
            <span className="font-bold whitespace-nowrap">{formatMoney(p.amount)} {t("own.egp")}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={onClose} className={secondaryButton}>{t("own.close")}</button>
      </div>
    </Modal>
  );
}

function Overview({ data }) {
  const { t } = useI18n();
  const egp = t("own.egp");
  const share = Math.min(100, Math.round((data.mrr / MRR_GOAL) * 100));
  const tiles = [
    ["own.super.mrr", `${formatMoney(data.mrr)} ${egp}`],
    ["own.super.month", `${formatMoney(data.revenueThisMonth)} ${egp}`],
    ["own.super.paying", data.paying],
    ["own.super.trials", data.trials],
  ];

  return (
    <div className="mb-6 space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs text-muted">{t(label)}</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-ink p-4 text-white">
        <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
          <span>{t("own.super.goal", { goal: formatMoney(MRR_GOAL) })}</span>
          <span>{data.mrr >= MRR_GOAL ? t("own.super.goalDone") : t("own.super.goalLeft", { n: formatMoney(MRR_GOAL - data.mrr) })}</span>
        </div>
        <div
          role="progressbar"
          aria-label={t("own.super.goal", { goal: formatMoney(MRR_GOAL) })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={share}
          className="mt-3 h-3 overflow-hidden rounded-full bg-white/20"
        >
          <div className="h-3 rounded-full bg-brand" style={{ width: `${share}%` }} />
        </div>
        <p className="mt-1 text-xs text-white/70">{share}%</p>
      </div>
      <p className="text-xs text-muted">
        {t("own.super.totals", { cafes: data.cafes, expired: data.expired, suspended: data.suspended, signups: data.signupsThisMonth })}
      </p>
    </div>
  );
}

function CafeRow({ cafe, onAction }) {
  const { t, lang } = useI18n();
  const name = (lang === "ar" && cafe.nameAr) || cafe.name;
  const state = cafeState(cafe);
  const suspended = cafe.status === "SUSPENDED";

  return (
    <li className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold text-ink break-words"><bdi>{name}</bdi></h2>
          <p className="text-xs text-muted break-all">
            <bdi>{cafe.ownerName}</bdi> · <bdi dir="ltr">{cafe.phone}</bdi> · <bdi dir="ltr">{cafe.ownerEmail}</bdi>
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold text-ink ${STATE_STYLE[state]}`}>{t(`own.super.${state}`)}</span>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-ink">
        <span className="font-bold">
          {cafe.daysLeft >= 0 ? t("own.super.daysLeft", { n: cafe.daysLeft }) : t("own.super.daysOver", { n: -cafe.daysLeft })}
        </span>
        <span>{cafe.lastOrderAt ? t("own.super.lastOrder", { date: shortDate(cafe.lastOrderAt) }) : t("own.super.noOrders")}</span>
        <span>{t("own.super.orders30", { n: cafe.ordersLast30 })}</span>
        <span>{t("own.super.tables", { n: cafe.tables })}</span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onAction("payment", cafe)} aria-label={t("own.super.recordName", { name })} className={primaryButton}>
          {t("own.super.record")}
        </button>
        <button type="button" onClick={() => onAction("history", cafe)} aria-label={t("own.super.historyName", { name })} className={secondaryButton}>
          {t("own.super.history")}
        </button>
        {cafe.phone && (
          <a href={waLink(cafe.phone)} target="_blank" rel="noreferrer" aria-label={t("own.super.whatsappName", { name })} className={secondaryButton}>
            {t("own.super.whatsapp")}
          </a>
        )}
        <select
          aria-label={t("own.super.planName", { name })}
          value={cafe.plan}
          onChange={(e) => onAction("plan", cafe, e.target.value)}
          className="min-h-[44px] rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink"
        >
          {Object.keys(PLAN_PRICE).map((plan) => (
            <option key={plan} value={plan}>{t(`own.super.${plan}`)}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => onAction("status", cafe)}
          aria-label={t(suspended ? "own.super.activateName" : "own.super.suspendName", { name })}
          className={`${secondaryButton} ${suspended ? "" : "!text-coral"}`}
        >
          {t(suspended ? "own.super.activate" : "own.super.suspend")}
        </button>
      </div>
    </li>
  );
}

function SuperPage() {
  const navigate = useNavigate();
  const { t, lang } = useI18n();
  const [overview, setOverview] = useState(null);
  const [cafes, setCafes] = useState(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [failed, setFailed] = useState(false);
  // {type: "payment" | "history" | "plan" | "status", cafe, plan}
  const [dialog, setDialog] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(
    async (signal) => {
      try {
        const [totals, list] = await Promise.all([getOverview(signal), getCafes(search, signal)]);
        if (signal?.aborted) return;
        setOverview(totals);
        setCafes(list);
        setFailed(false);
      } catch {
        if (!signal?.aborted) setFailed(true);
      }
    },
    [search]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function open(type, cafe, plan) {
    setActionError(null);
    setDialog({ type, cafe, plan });
  }

  async function confirmChange() {
    const { cafe, type, plan } = dialog;
    const change =
      type === "plan" ? { status: cafe.status, plan } : { status: cafe.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED", plan: cafe.plan };
    setBusy(true);
    try {
      await updateCafe(cafe.id, change);
      setDialog(null);
      await load();
    } catch (err) {
      setActionError(errorKey(err, "own.super.actionError"));
    } finally {
      setBusy(false);
    }
  }

  const name = dialog ? (lang === "ar" && dialog.cafe.nameAr) || dialog.cafe.name : "";

  return (
    <div>
      <div className="container max-md:!px-4 py-4">
        <div className="mb-3 flex flex-wrap justify-end gap-2">
          <Link to="/dashboard" className={secondaryButton}>{t("own.super.back")}</Link>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
            className={secondaryButton}
          >
            {t("own.nav.logout")}
          </button>
        </div>
        <div>
          <PageHead title={t("own.super.title")} />
          <ErrorNote>{failed && t("own.super.loadError")}</ErrorNote>
          {overview && <Overview data={overview} />}
          <input
            type="search"
            value={query}
            dir={autoDir(query)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("own.super.search")}
            aria-label={t("own.super.search")}
            className={`${inputClass} mb-4 sm:max-w-sm`}
          />
          {!cafes && !failed && <p className="text-sm text-muted">{t("own.loading")}</p>}
          {cafes?.length === 0 && <p className="text-sm text-muted">{t("own.super.empty")}</p>}
          <ul className="grid gap-3 xl:grid-cols-2">
            {cafes?.map((cafe) => (
              <CafeRow key={cafe.id} cafe={cafe} onAction={open} />
            ))}
          </ul>
        </div>
      </div>

      {dialog?.type === "payment" && (
        <PaymentDialog
          cafe={dialog.cafe}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            load();
          }}
        />
      )}
      {dialog?.type === "history" && <HistoryDialog cafe={dialog.cafe} onClose={() => setDialog(null)} />}
      {(dialog?.type === "status" || dialog?.type === "plan") && (
        <ConfirmDialog
          title={name}
          text={
            dialog.type === "plan"
              ? t("own.super.planConfirm", { name, plan: t(`own.super.${dialog.plan}`) })
              : t(dialog.cafe.status === "SUSPENDED" ? "own.super.activateConfirm" : "own.super.suspendConfirm", { name })
          }
          busy={busy}
          error={actionError && t(actionError)}
          onClose={() => setDialog(null)}
          onConfirm={confirmChange}
        />
      )}
    </div>
  );
}

export default SuperPage;
