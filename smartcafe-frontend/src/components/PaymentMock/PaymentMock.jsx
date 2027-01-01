import { useState } from "react";
import Button from "../ui/Button";
import { payOrder } from "../../services/orderService";
import { useI18n } from "../../i18n";

const METHODS = ["CASH", "CARD", "WALLET"];

// No money moves here: the guest asks to pay and the staff confirm it.
function PaymentMock({ orderId, amount, paymentStatus, paymentMethod, onRequested }) {
  const { t, label } = useI18n();
  const [method, setMethod] = useState("CASH");
  const [paying, setPaying] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handlePay() {
    setPaying(true);
    setFailed(false);

    try {
      const updated = await payOrder(orderId, method);

      if (onRequested) {
        onRequested(updated);
      }
    } catch {
      setFailed(true);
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
        {METHODS.map((id) => (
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

      {failed && (
        <p role="alert" className="text-xs text-coral mb-2">
          {t("pay.failed")}
        </p>
      )}

      <Button onClick={handlePay} disabled={paying} className="w-full min-h-[44px] disabled:opacity-60">
        {paying ? t("pay.processing") : t("pay.button", { amount })}
      </Button>
      <p className="text-[11px] text-muted text-center mt-2">{t("pay.hint")}</p>
    </fieldset>
  );
}

export default PaymentMock;
