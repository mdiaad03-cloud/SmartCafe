import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../../i18n";
import { parseOrderDate } from "../../utils/time";
import { formatMoney } from "./format";

// Only the slip is printed, on an 80mm roll. The rules live with the slip so
// they do not change how other pages (the QR cards) print.
const PRINT_CSS = `
.print-slip { display: none; }
@media print {
  @page { size: 80mm auto; margin: 0; }
  html, body { background: #fff !important; }
  body > *:not(.print-slip) { display: none !important; }
  .print-slip { display: block; width: 72mm; margin: 0 auto; padding: 3mm 0 8mm; color: #000; font-size: 12px; line-height: 1.5; }
}`;

const Row = ({ label, value, strong }) => (
  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: strong ? 800 : 400, fontSize: strong ? 15 : 12 }}>
    <span>{label}</span>
    <span dir="auto">{value}</span>
  </div>
);

const rule = { borderTop: "1px dashed #000", margin: "6px 0" };

// kind: "ticket" for the kitchen, "receipt" for the guest.
export default function PrintSlip({ order, kind, cafe, onDone }) {
  const { t, itemName, dir, lang } = useI18n();
  const receipt = kind === "receipt";

  useEffect(() => {
    window.addEventListener("afterprint", onDone);
    window.print();
    return () => window.removeEventListener("afterprint", onDone);
  }, [order, kind, onDone]);

  const cafeName = cafe ? (lang === "ar" ? cafe.nameAr || cafe.name : cafe.name || cafe.nameAr) : "";
  const when = parseOrderDate(order.createdAt);
  const whenText = Number.isNaN(when.getTime())
    ? ""
    : when.toLocaleString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "short", timeStyle: "short" });

  return createPortal(
    <div className="print-slip" dir={dir}>
      <style>{PRINT_CSS}</style>
      <div style={{ textAlign: "center" }}>
        {receipt && cafeName && <div style={{ fontWeight: 800, fontSize: 16 }} dir="auto">{cafeName}</div>}
        {receipt && cafe?.phone && <div dir="ltr">{cafe.phone}</div>}
        <div style={{ fontWeight: 700 }}>{t(receipt ? "own.print.receipt" : "own.print.ticket")}</div>
        <div style={{ fontWeight: 800, fontSize: 20 }}>
          {t("own.orders.number", { n: order.number ?? order.id })} · {t("own.orders.table", { n: order.tableNumber ?? "?" })}
        </div>
        <div>{whenText}</div>
      </div>
      <div style={rule} />
      {(order.items || []).map((item) => (
        <div key={item.id} style={{ marginBottom: 5 }}>
          <Row
            label={<strong style={{ fontSize: receipt ? 12 : 15 }}>{item.quantity} × <bdi>{itemName(item)}</bdi></strong>}
            value={receipt ? formatMoney(item.unitPrice * item.quantity) : ""}
          />
          {item.options?.length > 0 && <div>+ {item.options.map(itemName).join("، ")}</div>}
          {!receipt && item.note && <div style={{ fontWeight: 800 }} dir="auto">** {item.note}</div>}
          {!receipt && item.addedBy && <div dir="auto">{t("own.orders.by", { name: item.addedBy })}</div>}
        </div>
      ))}
      {receipt && (
        <>
          <div style={rule} />
          <Row label={t("own.print.subtotal")} value={formatMoney(order.subtotal)} />
          <Row label={t("own.print.service")} value={formatMoney(order.serviceAmount)} />
          <Row strong label={t("own.print.total")} value={`${formatMoney(order.total)} ${t("own.egp")}`} />
          <Row
            label={t("own.print.payment")}
            value={order.paymentStatus === "PAID" ? t(`own.method.${order.paymentMethod || "CASH"}`) : t("own.print.notPaid")}
          />
          <div style={rule} />
          <div style={{ textAlign: "center" }}>
            <div style={{ fontWeight: 800 }}>{t("own.print.notTax")}</div>
            <div>{t("own.print.thanks")}</div>
          </div>
        </>
      )}
    </div>,
    document.body
  );
}
