import { useEffect, useState } from "react";
import { cardClass, ConfirmDialog, ErrorNote, inputClass, Modal, primaryButton, secondaryButton, TextField } from "../Dashboard/ui";
import { errorKey } from "../Dashboard/errors";
import { formatMoney } from "../Dashboard/format";
import { METHODS } from "../Dashboard/OrderDialogs";
import { getPayments, recordPayment, updateCafe } from "../../services/adminService";
import { autoDir } from "../../utils/dir";
import { useI18n } from "../../i18n";
import { cafeName, daysLeftText, PLAN_PRICE, shortDate } from "./cafes";
import { PlanSelect } from "./parts";

function PaymentDialog({ cafe, onClose, onSaved }) {
  const { t, lang } = useI18n();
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
    <Modal title={t("own.super.recordName", { name: cafeName(cafe, lang) })} onClose={() => !saving && onClose()}>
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

function History({ cafeId, version }) {
  const { t } = useI18n();
  const [payments, setPayments] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getPayments(cafeId, controller.signal)
      .then((list) => {
        setPayments(Array.isArray(list) ? list : []);
        setFailed(false);
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [cafeId, version]);

  return (
    <div>
      <h3 className="text-xs font-semibold text-ink">{t("own.super.history")}</h3>
      <ErrorNote>{failed && t("own.super.loadError")}</ErrorNote>
      {!payments && !failed && <p className="mt-1 text-sm text-muted">{t("own.loading")}</p>}
      {payments?.length === 0 && <p className="mt-1 text-sm text-muted">{t("own.super.noPayments")}</p>}
      <ul>
        {payments?.map((p, i) => (
          <li key={p.id ?? i} className="flex justify-between gap-3 border-b border-dashed border-line py-2 text-sm text-ink">
            <div className="min-w-0">
              <p className="font-semibold">{t("own.super.paymentRow", { months: p.months, method: t(`own.method.${p.method}`) })}</p>
              <p className="text-xs text-muted break-words">
                <bdi dir="ltr">{shortDate(p.createdAt || p.paidAt || p.date)}</bdi>
                {p.note && <> · <bdi>{p.note}</bdi></>}
              </p>
            </div>
            <span className="font-bold whitespace-nowrap">{formatMoney(p.amount)} {t("own.egp")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SubscriptionCard({ cafe, onChanged }) {
  const { t, lang } = useI18n();
  const [paying, setPaying] = useState(false);
  // {status, plan, text} waiting for a yes.
  const [change, setChange] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const name = cafeName(cafe, lang);
  const days = daysLeftText(cafe);
  const suspended = cafe.status === "SUSPENDED";

  function ask(next) {
    setError(null);
    setChange(next);
  }

  async function confirmChange() {
    setBusy(true);
    try {
      await updateCafe(cafe.id, { status: change.status, plan: change.plan });
      setChange(null);
      await onChanged();
    } catch (err) {
      setError(errorKey(err, "own.super.actionError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="subscription-title" className={`${cardClass} space-y-4`}>
      <div>
        <h2 id="subscription-title" className="font-display text-lg font-extrabold text-ink">{t("own.super.subscription")}</h2>
        <p className="text-sm text-muted">
          {days && <span className="font-bold text-ink">{t(...days)}</span>}
          {days && cafe.paidUntil && " · "}
          {cafe.paidUntil && t("own.super.paidUntil", { date: shortDate(cafe.paidUntil) })}
        </p>
      </div>
      <PlanSelect
        value={cafe.plan}
        onChange={(plan) => ask({ status: cafe.status, plan, text: t("own.super.planConfirm", { name, plan: t(`own.super.${plan}`) }) })}
      />
      <button type="button" onClick={() => setPaying(true)} className={`${primaryButton} w-full`}>{t("own.super.record")}</button>
      <History cafeId={cafe.id} version={version} />
      <button
        type="button"
        onClick={() =>
          ask({
            status: suspended ? "ACTIVE" : "SUSPENDED",
            plan: cafe.plan,
            text: t(suspended ? "own.super.activateConfirm" : "own.super.suspendConfirm", { name }),
          })
        }
        className={`${secondaryButton} !text-coral`}
      >
        {t(suspended ? "own.super.activate" : "own.super.suspend")}
      </button>

      {paying && (
        <PaymentDialog
          cafe={cafe}
          onClose={() => setPaying(false)}
          onSaved={() => {
            setPaying(false);
            setVersion(version + 1);
            onChanged();
          }}
        />
      )}
      {change && (
        <ConfirmDialog title={name} text={change.text} busy={busy} error={error && t(error)} onClose={() => setChange(null)} onConfirm={confirmChange} />
      )}
    </section>
  );
}

export default SubscriptionCard;
