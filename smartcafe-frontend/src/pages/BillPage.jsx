import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import OrderLines from "../components/OrderLines/OrderLines";
import Totals from "../components/OrderLines/Totals";
import TableActions from "../components/TableActions/TableActions";
import { getBill } from "../services/guestService";
import { isSessionEnded } from "../hooks/useTableMenu";
import { useI18n } from "../i18n";

const POLL_MS = 5000;
const button = "inline-flex items-center justify-center min-h-[44px] rounded-full border border-line bg-white px-4 text-xs font-semibold text-ink cursor-pointer";

function Person({ person, items }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [copyState, setCopyState] = useState("");
  const name = person.name || t("cart.guest");
  const summary = t("bill.person", { name, amount: person.total });

  async function share() {
    setCopyState("");
    try {
      if (navigator.share) {
        await navigator.share({ text: summary });
        return;
      }
      await navigator.clipboard.writeText(summary);
      setCopyState("bill.copied");
    } catch (err) {
      // Closing the share sheet is not a failure.
      if (err?.name !== "AbortError") setCopyState("bill.copyFailed");
    }
  }

  return (
    <li className="rounded-2xl border border-line p-3">
      <p className="font-display font-bold text-ink break-words">{summary}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {items.length > 0 && (
          <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>
            {t(open ? "bill.hide" : "bill.show")}
          </button>
        )}
        <button type="button" className={button} aria-label={t("bill.shareOf", { name })} onClick={share}>
          {t("bill.share")}
        </button>
        <span role="status" className="text-xs text-muted">{copyState ? t(copyState) : ""}</span>
      </div>
      {open && (
        <div className="mt-2 pt-2 border-t border-dashed border-line">
          <OrderLines items={items} showName={false} />
        </div>
      )}
    </li>
  );
}

// Everything the table ordered in this session, split by person.
function BillPage({ session }) {
  const { t } = useI18n();
  const [bill, setBill] = useState(null);
  const [status, setStatus] = useState("loading");
  const token = session?.sessionToken;

  useEffect(() => {
    if (!token) {
      return;
    }
    let current = true;
    let timer = null;

    async function load() {
      try {
        const data = await getBill();
        if (!current) return;
        setBill(data);
        setStatus("ready");
      } catch (err) {
        if (!current) return;
        if (isSessionEnded(err)) {
          setStatus("ended");
          return;
        }
        setStatus((prev) => (prev === "ready" ? prev : "error"));
      }
      timer = setTimeout(load, POLL_MS);
    }

    load();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [token]);

  const message = !token ? "bill.noSession" : status === "ended" ? "error.sessionEnded" : status === "error" ? "bill.error" : status === "loading" ? "bill.loading" : null;

  if (message) {
    return (
      <div className="container py-16 text-center">
        <p role="status" className="text-sm text-muted mb-4">{t(message)}</p>
        <Link to="/menu" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
          {t("order.back")}
        </Link>
      </div>
    );
  }

  const items = bill.orders.flatMap((order) => order.items);

  return (
    <div className="container max-sm:!px-4 py-8 flex justify-center">
      <div className="w-full max-w-lg rounded-[28px] bg-white border border-line p-5 sm:p-6 shadow-sm space-y-6">
        <div className="text-center">
          <h1 className="font-display text-2xl font-extrabold text-ink">{t("bill.title")}</h1>
          {bill.tableNumber ? <p className="text-xs text-muted mt-1">{t("order.table", { n: bill.tableNumber })}</p> : null}
        </div>

        {bill.orders.length === 0 ? (
          <p className="text-center text-sm text-muted">{t("bill.empty")}</p>
        ) : (
          <>
            <ul className="space-y-3">
              {bill.people.map((person) => (
                <Person key={person.name || ""} person={person} items={items.filter((item) => (item.addedBy || "") === (person.name || ""))} />
              ))}
            </ul>

            <div>
              <Totals subtotal={bill.subtotal} service={bill.service} total={bill.total} />
              <dl className="mt-2 space-y-1 text-sm font-semibold text-ink">
                <div className="flex justify-between">
                  <dt>{t("bill.paid")}</dt>
                  <dd>{bill.paid} {t("common.egp")}</dd>
                </div>
                <div className="flex justify-between rounded-xl bg-sand px-3 py-2 font-extrabold">
                  <dt>{t("bill.due")}</dt>
                  <dd>{bill.due} {t("common.egp")}</dd>
                </div>
              </dl>
            </div>

            <div>
              <h2 className="font-display text-sm font-bold text-ink mb-1">{t("bill.orders")}</h2>
              <ul className="flex flex-wrap gap-2">
                {bill.orders.map((order) => (
                  <li key={order.id}>
                    <Link to={`/order/${order.id}`} className={button}>
                      {t("order.title", { n: order.number })}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        <TableActions sessionToken={token} />

        <Link to="/menu" className="flex items-center justify-center min-h-[44px] rounded-full bg-ink text-white text-sm font-medium px-4">
          {t("order.back")}
        </Link>
      </div>
    </div>
  );
}

export default BillPage;
