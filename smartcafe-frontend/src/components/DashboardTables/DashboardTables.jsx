import { useI18n } from "../../i18n";
import { secondaryButton } from "../MenuAdmin/fields";

const OPEN = ["PENDING", "PREPARING", "READY"];

function DashboardTables({ tables = [], orders = [], codes, onOpen, onEndSession, onEdit, onDelete, busyTableId = null }) {
  const { t } = useI18n();

  if (tables.length === 0) {
    return <p className="text-sm text-muted">{t("own.tables.empty")}</p>;
  }

  return (
    <ul className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {[...tables]
        .sort((a, b) => a.number - b.number)
        .map((table) => {
          const occupied = table.status === "OCCUPIED";
          const open = orders.filter((o) => o.tableId === table.id && OPEN.includes(o.status)).length;

          return (
            <li key={table.id} className={`flex flex-col rounded-2xl border border-line p-4 ${occupied ? "bg-peach" : "bg-white"}`}>
              <p className="font-display text-lg font-extrabold text-ink">{t("own.orders.table", { n: table.number })}</p>
              <p className="text-xs text-muted">{t("own.tables.seats", { n: table.seats })}</p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full ${occupied ? "bg-coral" : "bg-live"}`} />
                {t(occupied ? "own.tables.occupied" : "own.tables.available")}
              </p>
              {occupied && <p className="text-xs text-muted mt-1">{t("own.tables.openCount", { n: open })}</p>}
              {occupied && codes?.[table.id] && (
                <div className="mt-2 rounded-xl bg-cream border border-line px-3 py-2 text-center">
                  <p className="text-xs text-muted">{t("own.tables.code")}</p>
                  <p dir="ltr" className="font-mono text-2xl font-extrabold tracking-[0.3em]! text-ink">{codes[table.id]}</p>
                </div>
              )}

              <div className="mt-auto pt-3 grid gap-2">
                {!occupied && onOpen && (
                  <button
                    type="button"
                    onClick={() => onOpen(table)}
                    disabled={busyTableId === table.id}
                    aria-label={t("own.tables.openName", { n: table.number })}
                    className={`${secondaryButton} w-full`}
                  >
                    {t("own.tables.open")}
                  </button>
                )}
                {occupied && onEndSession && (
                  <button
                    type="button"
                    onClick={() => onEndSession(table)}
                    disabled={busyTableId === table.id}
                    className="min-h-[44px] w-full rounded-full bg-ink text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {t("own.tables.end")}
                  </button>
                )}
                {(onEdit || onDelete) && (
                  <div className="flex gap-2">
                    {onEdit && (
                      <button type="button" onClick={() => onEdit(table)} aria-label={t("own.tables.editName", { n: table.number })} className={`${secondaryButton} flex-1`}>
                        {t("own.edit")}
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(table)}
                        aria-label={t("own.tables.deleteName", { n: table.number })}
                        className={`${secondaryButton} flex-1 !text-coral`}
                      >
                        {t("own.delete")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
    </ul>
  );
}

export default DashboardTables;
