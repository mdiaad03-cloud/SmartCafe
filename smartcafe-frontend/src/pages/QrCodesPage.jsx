import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import QRCode from "qrcode";
import Button from "../components/ui/Button";
import { addTable, getTables } from "../services/tableService";
import { buildTableUrl } from "../utils/qr";

function QrCodesPage() {
  const [tables, setTables] = useState([]);
  const [status, setStatus] = useState("loading");
  const [number, setNumber] = useState("");
  const [seats, setSeats] = useState(4);
  const [formError, setFormError] = useState("");
  const [adding, setAdding] = useState(false);

  async function loadTables(signal) {
    try {
      setTables(await getTables(signal));
      setStatus("success");
    } catch {
      if (!(signal && signal.aborted)) {
        setStatus("error");
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadTables(controller.signal);
    return () => controller.abort();
  }, []);

  async function handleAdd(event) {
    event.preventDefault();

    const tableNumber = Number(number);
    const seatCount = Number(seats);

    if (!Number.isInteger(tableNumber) || tableNumber < 1 || !Number.isInteger(seatCount) || seatCount < 1) {
      setFormError("Enter a table number and seat count of at least 1.");
      return;
    }

    if (tables.some((t) => t.number === tableNumber)) {
      setFormError(`Table ${tableNumber} already exists.`);
      return;
    }

    setFormError("");
    setAdding(true);

    try {
      await addTable({ number: tableNumber, seats: seatCount });
      setNumber("");
      await loadTables();
    } catch {
      setFormError("Could not add the table.");
    } finally {
      setAdding(false);
    }
  }

  async function handleDownload(table) {
    const dataUrl = await QRCode.toDataURL(buildTableUrl(table.qrToken), { width: 600, margin: 2 });
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `table-${table.number}-qr.png`;
    link.click();
  }

  return (
    <div className="container py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print:hidden">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">Table QR codes</h1>
          <p className="text-xs text-muted">Print these and place one on each table.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
            ← Dashboard
          </Link>
          <Button variant="dark" onClick={() => window.print()} className="min-h-[44px]">
            Print all
          </Button>
        </div>
      </div>

      <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3 mb-8 print:hidden" aria-label="Add a table">
        <div>
          <label htmlFor="table-number" className="block text-xs font-semibold text-ink mb-1">
            Table number
          </label>
          <input
            id="table-number"
            type="number"
            min="1"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            className="w-32 min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="table-seats" className="block text-xs font-semibold text-ink mb-1">
            Seats
          </label>
          <input
            id="table-seats"
            type="number"
            min="1"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            className="w-24 min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm"
          />
        </div>
        <Button type="submit" disabled={adding} className="min-h-[44px] disabled:opacity-60">
          {adding ? "Adding..." : "Add table"}
        </Button>
        {formError && (
          <p role="alert" className="text-xs text-coral basis-full">
            {formError}
          </p>
        )}
      </form>

      {status === "loading" && <p className="text-sm text-muted">Loading tables...</p>}
      {status === "error" && <p className="text-sm text-coral">Could not load tables. Check that the server is running.</p>}
      {status === "success" && tables.length === 0 && <p className="text-sm text-muted">No tables yet. Add your first one above.</p>}

      <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {tables.map((table) => (
          <li key={table.id} className="rounded-2xl border border-line bg-white p-4 text-center break-inside-avoid">
            <p className="font-display font-extrabold text-ink mb-3">Table {table.number}</p>
            <div className="flex justify-center mb-3">
              <QRCodeSVG value={buildTableUrl(table.qrToken)} size={140} marginSize={2} title={`QR code for table ${table.number}`} />
            </div>
            <p className="text-[11px] text-muted mb-2">{table.seats} seats · scan to order</p>
            <button
              type="button"
              onClick={() => handleDownload(table)}
              className="min-h-[44px] text-xs font-semibold text-coral underline cursor-pointer print:hidden"
            >
              Download PNG
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default QrCodesPage;
