import { useCallback, useEffect, useState } from "react";
import DashboardTables from "../components/DashboardTables/DashboardTables";
import { useDashboard } from "../components/Dashboard/context";
import { errorKey, serverMessage } from "../components/Dashboard/errors";
import { ConfirmDialog, ErrorNote, Modal, PageHead, primaryButton, secondaryButton, TextField } from "../components/Dashboard/ui";
import { addTable, deleteTable, endSession, getTableCodes, getTables, openTable, updateTable } from "../services/tableService";
import { ADMIN_ROLES, BOOKING_ROLES, hasRole } from "../services/authService";
import { useI18n } from "../i18n";

const REFRESH_MS = 8000;

function TableDialog({ table, onClose, onSaved }) {
  const { t } = useI18n();
  const [number, setNumber] = useState(table ? String(table.number) : "");
  const [seats, setSeats] = useState(table ? String(table.seats) : "4");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const values = { number: Number(number), seats: Number(seats) };
    if (!Object.values(values).every((v) => Number.isInteger(v) && v >= 1)) {
      setError("own.tables.invalid");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await (table ? updateTable(table.id, values) : addTable(values));
      onSaved();
    } catch (err) {
      setError(errorKey(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={table ? t("own.tables.editTitle", { n: table.number }) : t("own.tables.addTitle")} onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label={t("own.tables.number")} type="number" inputMode="numeric" min="1" value={number} onChange={(e) => setNumber(e.target.value)} />
        <TextField label={t("own.tables.seatsLabel")} type="number" inputMode="numeric" min="1" value={seats} onChange={(e) => setSeats(e.target.value)} />
        <ErrorNote>{error && t(error)}</ErrorNote>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButton}>{t("own.cancelBtn")}</button>
          <button type="submit" disabled={saving} className={primaryButton}>{t(saving ? "own.saving" : "own.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

function TablesPage() {
  const { t } = useI18n();
  const { orders } = useDashboard();
  const [tables, setTables] = useState([]);
  // tableId -> current code of its open session
  const [codes, setCodes] = useState({});
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  // {type: "form" | "delete" | "force", table}
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState(null);
  const admin = hasRole(ADMIN_ROLES);
  const booking = hasRole(BOOKING_ROLES);

  const load = useCallback(async (signal) => {
    try {
      const [list, openCodes] = await Promise.all([
        getTables(signal),
        // A failed codes request keeps the codes already shown.
        booking ? getTableCodes(signal).catch(() => null) : null,
      ]);
      setTables(list);
      if (openCodes) setCodes(Object.fromEntries(openCodes.map(({ tableId, code }) => [tableId, code])));
      setStatus("ready");
    } catch {
      if (!signal?.aborted) setStatus((s) => (s === "ready" ? s : "error"));
    }
  }, [booking]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    const timer = setInterval(() => !document.hidden && load(controller.signal), REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [load]);

  const open = (type, table) => {
    setDialogError(null);
    setDialog({ type, table });
  };

  async function end(table, force) {
    setBusyId(table.id);
    setError(null);
    try {
      await endSession(table.id, undefined, force);
      setDialog(null);
      await load();
    } catch (err) {
      if (!force && serverMessage(err) === "table has unpaid orders") open("force", table);
      else if (force) setDialogError(errorKey(err, "own.tables.endError"));
      else setError(errorKey(err, "own.tables.endError"));
    } finally {
      setBusyId(null);
    }
  }

  async function openForGuests(table) {
    setBusyId(table.id);
    setError(null);
    try {
      await openTable(table.id);
      await load();
    } catch (err) {
      setError(errorKey(err, "own.tables.openError"));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(table) {
    setBusyId(table.id);
    try {
      await deleteTable(table.id);
      setDialog(null);
      await load();
    } catch (err) {
      setDialogError(errorKey(err));
    } finally {
      setBusyId(null);
    }
  }

  const busy = tables.filter((table) => table.status === "OCCUPIED").length;

  return (
    <div>
      <PageHead title={t("own.tables.title")} subtitle={status === "ready" ? t("own.tables.summary", { busy, total: tables.length }) : ""}>
        {admin && (
          <button type="button" onClick={() => open("form")} className={primaryButton}>{t("own.tables.add")}</button>
        )}
      </PageHead>
      <ErrorNote>{error ? t(error) : status === "error" && t("own.tables.loadError")}</ErrorNote>
      {status === "loading" ? (
        <p className="text-sm text-muted">{t("own.loading")}</p>
      ) : (
        <>
          {booking && tables.length > 0 && <p className="mb-3 text-xs text-muted">{t("own.tables.codeHint")}</p>}
          <DashboardTables
            tables={tables}
            orders={orders}
            codes={codes}
            busyTableId={busyId}
            onOpen={booking ? openForGuests : undefined}
            onEndSession={booking ? (table) => end(table, false) : undefined}
            onEdit={admin ? (table) => open("form", table) : undefined}
            onDelete={admin ? (table) => open("delete", table) : undefined}
          />
        </>
      )}

      {dialog?.type === "form" && (
        <TableDialog
          table={dialog.table}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            load();
          }}
        />
      )}
      {dialog?.type === "delete" && (
        <ConfirmDialog
          title={t("own.tables.deleteName", { n: dialog.table.number })}
          text={t("own.tables.deleteConfirm", { n: dialog.table.number })}
          confirmLabel={t("own.delete")}
          busy={busyId === dialog.table.id}
          error={dialogError && t(dialogError)}
          onClose={() => setDialog(null)}
          onConfirm={() => remove(dialog.table)}
        />
      )}
      {dialog?.type === "force" && (
        <ConfirmDialog
          title={t("own.tables.unpaidTitle", { n: dialog.table.number })}
          text={t("own.tables.unpaidText")}
          confirmLabel={t("own.tables.force")}
          busy={busyId === dialog.table.id}
          error={dialogError && t(dialogError)}
          onClose={() => setDialog(null)}
          onConfirm={() => end(dialog.table, true)}
        />
      )}
    </div>
  );
}

export default TablesPage;
