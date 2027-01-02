import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import QRCode from "qrcode";
import { getTableQrCodes, rotateQr } from "../services/tableService";
import { buildTableUrl } from "../utils/qr";
import { assetUrl } from "../utils/assets";
import { useDashboard } from "../components/Dashboard/context";
import { saveSetup } from "../components/Dashboard/Checklist";
import { errorKey } from "../components/Dashboard/errors";
import { ConfirmDialog, darkButton, ErrorNote, PageHead, secondaryButton } from "../components/Dashboard/ui";
import { useI18n } from "../i18n";

// Both languages are printed on every card, whatever the screen's language.
const INSTRUCTION_AR = "امسح الكود بالكاميرا واطلب من مكانك";
const INSTRUCTION_EN = "Scan with your camera and order from your seat";

function QrCodesPage() {
  const { t } = useI18n();
  const { cafe } = useDashboard();
  const [tables, setTables] = useState([]);
  const [status, setStatus] = useState("loading");
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(false);

  const load = useCallback(async (signal) => {
    try {
      setTables(await getTableQrCodes(signal));
      setStatus("ready");
    } catch {
      if (!signal?.aborted) setStatus("error");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function markPrinted() {
    if (cafe?.slug) saveSetup(cafe.slug, { printed: true });
  }

  function handlePrint() {
    markPrinted();
    window.print();
  }

  async function downloadAll() {
    setBusy(true);
    setError(null);
    try {
      const { zipSync } = await import("fflate");
      const files = {};
      for (const table of tables) {
        const image = await QRCode.toDataURL(buildTableUrl(table.qrToken), { width: 768, margin: 4 });
        files[`table-${table.number}-qr.png`] = Uint8Array.from(atob(image.split(",")[1]), c => c.charCodeAt(0));
      }
      const url = URL.createObjectURL(new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${cafe?.slug || "smartcafe"}-tables.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      markPrinted();
    } catch {
      setError("own.qr.zipError");
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(table) {
    markPrinted();
    const dataUrl = await QRCode.toDataURL(buildTableUrl(table.qrToken), { width: 768, margin: 4 });
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `table-${table.number}-qr.png`;
    link.click();
  }

  async function replace() {
    setBusy(true);
    setError(null);
    try {
      const updated = await rotateQr(target.id);
      setTables((list) => list.map((table) => (table.id === updated.id ? { ...table, ...updated } : table)));
      setTarget(null);
      setNotice(true);
    } catch (err) {
      setError(errorKey(err, "own.qr.actionError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {/* The site header sits outside this page, so it is hidden from here. */}
      <style>{"@media print { header, footer { display: none !important; } }"}</style>
      <div className="print:hidden">
        <PageHead title={t("own.qr.title")} subtitle={t("own.qr.subtitle")}>
          <Link to="/dashboard/tables" className={secondaryButton}>{t("own.qr.manage")}</Link>
          <button type="button" onClick={downloadAll} disabled={busy || !tables.length} className={secondaryButton}>{t("own.qr.zip")}</button>
          <button type="button" onClick={handlePrint} disabled={tables.length === 0} className={darkButton}>
            {t("own.qr.printAll")}
          </button>
        </PageHead>
        {error && !target && <ErrorNote>{t(error)}</ErrorNote>}
        {notice && <p role="status" className="mb-3 rounded-xl bg-mint px-3 py-2 text-sm text-ink">{t("own.qr.rotated")}</p>}
        {status === "loading" && <p className="text-sm text-muted">{t("own.loading")}</p>}
        <ErrorNote>{status === "error" && t("own.qr.loadError")}</ErrorNote>
        {status === "ready" && tables.length === 0 && <p className="text-sm text-muted">{t("own.qr.empty")}</p>}
      </div>

      <ul className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-2 print:gap-3">
        {[...tables]
          .sort((a, b) => a.number - b.number)
          .map((table) => (
            <li key={table.id} className="rounded-[24px] border-2 border-ink bg-white p-5 text-center break-inside-avoid">
              <div className="flex items-center justify-center gap-2 min-h-10">
                {cafe?.logo && <img src={assetUrl(cafe.logo)} alt="" className="w-10 h-10 rounded-lg object-cover" />}
                {cafe && (
                  <p className="font-display text-base font-extrabold text-ink break-words">
                    <bdi>{cafe.nameAr || cafe.name}</bdi>
                  </p>
                )}
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-ink">{t("own.orders.table", { n: table.number })}</p>
              <div className="my-3 flex justify-center">
                <QRCodeSVG value={buildTableUrl(table.qrToken)} size={190} marginSize={4} title={t("own.qr.codeTitle", { n: table.number })} />
              </div>
              {table.accessCode && (
                <p className="mb-2 inline-block rounded-lg border border-line bg-cream px-3 py-1 font-mono text-sm font-extrabold tracking-widest text-ink">
                  {t("own.qr.accessCode", { code: table.accessCode })}
                </p>
              )}
              <p lang="ar" dir="rtl" className="text-sm font-bold text-ink">{INSTRUCTION_AR}</p>
              <p lang="en" dir="ltr" className="text-xs text-muted">{INSTRUCTION_EN}</p>
              <div className="mt-3 flex gap-2 print:hidden">
                <button type="button" onClick={() => handleDownload(table)} aria-label={t("own.qr.downloadName", { n: table.number })} className={`${secondaryButton} flex-1`}>
                  {t("own.qr.download")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError(null);
                    setNotice(false);
                    setTarget(table);
                  }}
                  aria-label={t("own.qr.rotateName", { n: table.number })}
                  className={`${secondaryButton} flex-1 !text-coral`}
                >
                  {t("own.qr.rotate")}
                </button>
              </div>
            </li>
          ))}
      </ul>

      {target && (
        <ConfirmDialog
          title={t("own.qr.rotateTitle", { n: target.number })}
          text={t("own.qr.rotateText")}
          confirmLabel={t("own.qr.rotate")}
          busy={busy}
          error={error && t(error)}
          onClose={() => setTarget(null)}
          onConfirm={replace}
        />
      )}
    </div>
  );
}

export default QrCodesPage;
