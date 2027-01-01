import { useI18n } from "../../i18n";
function DashboardTables({ tables = [], orders = [], onEndSession, busyTableId = null }) {
  const { t } = useI18n();

  if (tables.length === 0) {
    return <p className="text-sm text-muted">{t("tables.empty")}</p>;
  }

  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {[...tables]
        .sort((a, b) => a.number - b.number)
        .map((table) => {
          const occupied = table.status === "OCCUPIED";
          const openOrders = orders.filter(
            (o) => !["READY", "DELIVERED", "CANCELLED"].includes(o.status) && o.tableSession && o.tableSession.cafeTable && o.tableSession.cafeTable.id === table.id
          ).length;

          return (
            <li key={table.id} className={`rounded-2xl border border-line p-4 ${occupied ? "bg-peach" : "bg-white"}`}>
              <p className="font-display font-extrabold text-ink">{t("order.table", { n: table.number })}</p>
              <p className="text-xs text-muted">{t("tables.seats", { n: table.seats })}</p>

              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <span className={`w-2 h-2 rounded-full ${occupied ? "bg-coral" : "bg-live"}`} />
                {occupied ? t("tables.occupied") : t("tables.available")}
              </p>

              {occupied && <p className="text-[11px] text-muted mt-1">{t(openOrders === 1 ? "tables.openOne" : "tables.openMany", { n: openOrders })}</p>}

              {occupied && onEndSession && (
                <button
                  type="button"
                  onClick={() => onEndSession(table.id)}
                  disabled={busyTableId === table.id}
                  className="mt-3 min-h-[44px] w-full rounded-full bg-ink text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {t("tables.end")}
                </button>
              )}
            </li>
          );
        })}
    </ul>
  );
}

export default DashboardTables;
