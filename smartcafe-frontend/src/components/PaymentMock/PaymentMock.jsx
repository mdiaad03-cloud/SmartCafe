import { useState } from "react";
import Button from "../ui/Button";
import { payOrder } from "../../services/orderService";
import { isBackendUnavailable } from "../../utils/backend";

const PAID_KEY = "smartcafe_paid_orders";

const METHODS = [
  { id: "CASH", label: "Cash at the bar" },
  { id: "CARD", label: "Card" },
  { id: "WALLET", label: "Mobile wallet" },
];

function readPaid() {
  try {
    const raw = localStorage.getItem(PAID_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePaid(orderId, method) {
  try {
    localStorage.setItem(PAID_KEY, JSON.stringify({ ...readPaid(), [orderId]: { method } }));
  } catch {
    // Not being able to remember the payment is fine for a demo.
  }
}

// A demo-only payment box. No real money moves anywhere.
function PaymentMock({ orderId, amount, onPaid }) {
  const [method, setMethod] = useState("CASH");
  const [paidWith, setPaidWith] = useState(() => (readPaid()[orderId] ? readPaid()[orderId].method : null));
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  async function handlePay() {
    setPaying(true);
    setError("");

    try {
      try {
        await payOrder(orderId, method);
      } catch (err) {
        // No pay endpoint on the backend yet: keep the demo going locally.
        if (!isBackendUnavailable(err)) {
          throw err;
        }
      }

      savePaid(orderId, method);
      setPaidWith(method);

      if (onPaid) {
        onPaid(method);
      }
    } catch {
      setError("Payment failed. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  if (paidWith) {
    const label = METHODS.find((m) => m.id === paidWith)?.label || paidWith;

    return (
      <div role="status" className="rounded-2xl bg-mint p-4 text-center">
        <p className="font-display font-extrabold text-ink">Paid ✓</p>
        <p className="text-xs text-muted mt-1">{label} · demo payment, no real money was charged</p>
      </div>
    );
  }

  return (
    <fieldset className="rounded-2xl border border-line p-4">
      <legend className="px-2 font-display text-sm font-bold text-ink">Pay for this order</legend>

      <div className="space-y-2 mb-4">
        {METHODS.map((m) => (
          <label key={m.id} className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink">
            <input
              type="radio"
              name={`payment-${orderId}`}
              value={m.id}
              checked={method === m.id}
              onChange={() => setMethod(m.id)}
              className="w-4 h-4 accent-coral"
            />
            {m.label}
          </label>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-xs text-coral mb-2">
          {error}
        </p>
      )}

      <Button onClick={handlePay} disabled={paying} className="w-full min-h-[44px] disabled:opacity-60">
        {paying ? "Processing..." : `Pay ${amount} EGP`}
      </Button>
      <p className="text-[11px] text-muted text-center mt-2">Demo payment only</p>
    </fieldset>
  );
}

export default PaymentMock;
