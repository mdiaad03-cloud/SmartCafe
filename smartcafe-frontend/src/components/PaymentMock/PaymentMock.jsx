import { useState } from "react";
import Button from "../ui/Button";
import { payOrder } from "../../services/orderService";
import { useI18n } from "../../i18n";
import { useCafe } from "../../context/cafe";

const METHODS = ["CASH", "CARD", "WALLET"];

// No money moves here: the guest asks to pay and the staff confirm it.
function PaymentMock({ orderId, amount, paymentStatus, paymentMethod, instapayHandle, onRequested }) {
  const { t, label, errorText } = useI18n();
  const [method, setMethod] = useState("CASH");
  const [paying, setPaying] = useState(false);
  const [failed, setFailed] = useState(null);
  const [copied, setCopied] = useState(false);
  const { closed } = useCafe();
  const methods = instapayHandle ? [...METHODS, "INSTAPAY"] : METHODS;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(instapayHandle);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function handlePay() {
    setPaying(true);
    setFailed(null);

    try {
      const updated = await payOrder(orderId, method);

      if (onRequested) {
        onRequested(updated);
      }
    } catch (err) {
      setFailed({ raw: err?.response?.data?.error });
    } finally {
      setPaying(false);
    }
  }

  if (paymentStatus === "PAID") {
    return (
      <div role="status" className="rounded-2xl bg-mint p-4 text-center">
        <p className="font-display font-extrabold text-ink">{t("pay.paid")}</p>
        <p className="text-xs text-muted mt-1">{t("pay.confirmed")}</p>
      </div>
    );
  }

  if (paymentStatus === "REQUESTED") {
    return (
      <div role="status" className="rounded-2xl bg-sand p-4 text-center">
        <p className="font-display font-extrabold text-ink">{t("pay.waiting")}</p>
        <p className="text-xs text-muted mt-1">
          {paymentMethod ? `${label("method", paymentMethod)} · ` : ""}
          {amount} {t("common.egp")}
        </p>
      </div>
    );
  }

  return (
    <fieldset className="rounded-2xl border border-line p-4">
      <legend className="px-2 font-display text-sm font-bold text-ink">{t("pay.legend")}</legend>

      <div className="space-y-2 mb-4">
        {methods.map((id) => (
          <label key={id} className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink">
            <input
              type="radio"
              name={`payment-${orderId}`}
              value={id}
              checked={method === id}
              onChange={() => setMethod(id)}
              className="w-4 h-4 accent-coral"
            />
            {t(`method.${id}`)}
          </label>
        ))}
      </div>

      {method === "INSTAPAY" && instapayHandle && (
        <div className="rounded-xl bg-sand p-3 mb-3 text-sm text-ink">
          <p className="text-xs">{t("pay.instapayTo")}</p>
          <div className="flex items-center justify-between gap-2">
            <bdi dir="ltr" className="font-bold break-all">{instapayHandle}</bdi>
            <button type="button" onClick={handleCopy} className="min-h-[44px] min-w-[44px] shrink-0 rounded-full border border-line bg-white px-3 text-xs font-semibold cursor-pointer">
              {t(copied ? "pay.copied" : "pay.copy")}
            </button>
          </div>
        </div>
      )}

      {failed && (
        <p role="alert" className="text-xs text-coral mb-2">
          {errorText(failed.raw, "pay.failed")}
        </p>
      )}

      <Button onClick={handlePay} disabled={paying || closed} className="w-full min-h-[44px] disabled:opacity-60">
        {paying ? t("pay.processing") : t(method === "INSTAPAY" ? "pay.instapayButton" : "pay.button", { amount })}
      </Button>
      <p className="text-[11px] text-muted text-center mt-2">{t(method === "INSTAPAY" ? "pay.instapayHint" : "pay.hint")}</p>
    </fieldset>
  );
}

export default PaymentMock;
