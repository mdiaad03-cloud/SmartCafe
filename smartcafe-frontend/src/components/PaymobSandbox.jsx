import { useState } from "react";
import { useI18n } from "../i18n";
import api from "../services/api";

export default function PaymobSandbox({ plan, order }) {
  const { lang } = useI18n();
  const label = (ar, en) => lang === "ar" ? ar : en;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const price = plan ? (plan === "PRO" ? 599 : 299) : order.total;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const recurring = data.get("recurring") === "on";
    data.delete("recurring");
    const buyer = Object.fromEntries(data);
    setBusy(true);
    try {
      const { data: response } = await api.post(plan ? "/api/paymob/subscribe" : "/api/paymob/orders/" + order.id,
        plan ? { buyer, plan, recurring } : buyer);
      const target = new URL(response.checkoutUrl);
      if (target.origin !== "https://accept.paymob.com" || target.pathname !== "/unifiedcheckout/") throw new Error();
      window.location.assign(target.href);
    } catch {
      setMessage(label("تعذّر بدء الدفع. راجع حالة العملية قبل المحاولة تاني.", "Checkout unavailable. Check the payment status before retrying."));
      setBusy(false);
    }
  }
  async function cancel() {
    if (busy || !window.confirm(label("توقف التجديد التلقائي؟", "Stop automatic renewal?"))) return;
    setBusy(true);
    try {
      await api.post("/api/paymob/cancel");
      setMessage(label("تم إيقاف التجديد.", "Renewal stopped."));
    } catch {
      setMessage(label("الإلغاء غير مؤكد. راجع الدعم.", "Cancellation unconfirmed. Contact support."));
    } finally { setBusy(false); }
  }

  return <details className="rounded-2xl border border-line p-4 text-sm">
    <summary className="cursor-pointer font-bold">{label("دفع تجريبي فقط", "Test checkout only")} · Paymob</summary>
    <form onSubmit={submit} className="mt-3 grid gap-3">
      <p>{label("استخدم بيانات اختبار فقط.", "Use test data only.")}</p>
      {[
        ["firstName", label("الاسم الأول", "First name"), "text"],
        ["lastName", label("اسم العيلة", "Last name"), "text"],
        ["email", label("الإيميل", "Email"), "email"],
        ["phone", label("رقم التليفون", "Phone"), "tel"],
      ].map(([name, title, type]) => <label key={name}>{title}
        <input required name={name} type={type} className="block w-full rounded-lg border border-line p-2" />
      </label>)}
      {plan && <label><input type="checkbox" name="recurring" required /> {label(
        `أوافق على دفع ${price} ج.م الآن وتجديد الاشتراك بنفس المبلغ كل ٣٠ يوم لحد الإلغاء.`,
        `I agree to pay EGP ${price} now and every 30 days until cancelled.`)}</label>}
      <button disabled={busy} className="rounded-xl bg-ink p-3 text-white">{label("الدفع التجريبي", "Test payment")} · {price} EGP</button>
    </form>
    {plan && <button type="button" disabled={busy} onClick={cancel} className="mt-3 underline">{label("إيقاف التجديد", "Stop renewal")}</button>}
    {message && <p role="status">{message}</p>}
  </details>;
}
