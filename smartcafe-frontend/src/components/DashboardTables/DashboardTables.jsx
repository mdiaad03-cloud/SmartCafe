function DashboardTables({ tables = [], orders = [], onEndSession, busyTableId = null }) {
  if (tables.length === 0) {
    return <p className="text-sm text-muted">No tables to show.</p>;
  }

  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {[...tables]
        .sort((a, b) => a.number - b.number)
        .map((table) => {
          const occupied = table.status === "OCCUPIED";
          const openOrders = orders.filter(
            (o) => o.status !== "READY" && o.tableSession && o.tableSession.cafeTable && o.tableSession.cafeTable.id === table.id
          ).length;

          return (
            <li key={table.id} className={`rounded-2xl border border-line p-4 ${occupied ? "bg-peach" : "bg-white"}`}>
              <p className="font-display font-extrabold text-ink">Table {table.number}</p>
              <p className="text-xs text-muted">{table.seats} seats</p>

              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <span className={`w-2 h-2 rounded-full ${occupied ? "bg-coral" : "bg-live"}`} />
                {occupied ? "Occupied" : "Available"}
              </p>

              {occupied && <p className="text-[11px] text-muted mt-1">{openOrders} open {openOrders === 1 ? "order" : "orders"}</p>}

              {occupied && onEndSession && (
                <button
                  type="button"
                  onClick={() => onEndSession(table.id)}
                  disabled={busyTableId === table.id}
                  className="mt-3 min-h-[44px] w-full rounded-full bg-ink text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  End session
                </button>
              )}
            </li>
          );
        })}
    </ul>
  );
}

export default DashboardTables;
