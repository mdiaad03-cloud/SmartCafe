import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import Button from "../ui/Button";
import { extractQrToken } from "../../utils/qr";
import { getTables, startSessionByCode } from "../../services/tableService";
import { useI18n } from "../../i18n";

function normalizeDigits(raw) {
  return String(raw || "")
    .trim()
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

// Lets a guest scan a table QR with the camera, pick a table with its 4-digit code, or paste the link by hand.
function QrScannerModal({ isOpen, onClose, onResult, onSessionStarted, onStartDemo }) {
  const { t, errorText } = useI18n();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const onResultRef = useRef(onResult);
  const [cameraError, setCameraError] = useState("");
  const [manualValue, setManualValue] = useState("");
  const [manualError, setManualError] = useState("");
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [tableCode, setTableCode] = useState("");
  const [codeError, setCodeError] = useState(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    if (!isOpen) {
      setTables([]);
      setSelectedTable(null);
      setTableCode("");
      setCodeError(null);
      setJoining(false);
      return undefined;
    }

    const controller = new AbortController();
    Promise.resolve(getTables(controller.signal))
      .then((list) => {
        if (!controller.signal.aborted && Array.isArray(list)) {
          setTables([...list].sort((a, b) => a.number - b.number));
        }
      })
      .catch(() => {
        // Silently hide table picker when tables cannot be loaded; camera and manual link remain available.
      });

    return () => controller.abort();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    let cancelled = false;
    let frame = null;
    let stream = null;

    function scanFrame() {
      if (cancelled) {
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height, { inversionAttempts: "dontInvert" });
        const token = code ? extractQrToken(code.data) : null;

        if (token) {
          onResultRef.current(token);
          return;
        }
      }

      frame = requestAnimationFrame(scanFrame);
    }

    async function startCamera() {
      setCameraError("");

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError("scan.noCamera");
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        scanFrame();
      } catch {
        setCameraError("scan.denied");
      }
    }

    startCamera();

    return () => {
      cancelled = true;

      if (frame) {
        cancelAnimationFrame(frame);
      }

      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function handleKey(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  function handleSelectTable(table) {
    setSelectedTable(table);
    setTableCode("");
    setCodeError(null);
  }

  async function handleCodeSubmit(event) {
    event.preventDefault();
    if (!selectedTable) {
      return;
    }
    const normalized = normalizeDigits(tableCode);
    if (!/^\d{4}$/.test(normalized)) {
      setCodeError({ key: "scan.codeInvalid" });
      return;
    }
    setJoining(true);
    setCodeError(null);
    try {
      const started = await startSessionByCode(selectedTable.id, normalized);
      onSessionStarted?.(started);
    } catch (err) {
      setCodeError({ key: "scan.wrongCode", raw: err?.response?.data?.error });
    } finally {
      setJoining(false);
    }
  }

  function handleManualSubmit(event) {
    event.preventDefault();

    const token = extractQrToken(manualValue);

    if (!token) {
      setManualError("scan.invalid");
      return;
    }

    setManualError("");
    onResult(token);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div role="dialog" aria-modal="true" aria-label={t("scan.dialog")} className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[28px] bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-extrabold text-ink">{t("scan.title")}</h2>
          <button type="button" onClick={onClose} aria-label={t("scan.close")} className="min-w-[44px] min-h-[44px] text-muted hover:text-ink cursor-pointer">
            ✕
          </button>
        </div>

        {cameraError ? (
          <p role="alert" className="rounded-xl bg-sand p-3 text-xs text-ink mb-3">
            {t(cameraError)}
          </p>
        ) : (
          <div className="relative overflow-hidden rounded-2xl bg-ink aspect-square mb-3">
            <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
            <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/80" />
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" />

        {onStartDemo && (
          <div className="mb-3">
            <Button type="button" onClick={onStartDemo} className="w-full min-h-[44px] bg-brand text-ink font-bold">
              {t("demo.tryTableBtn")}
            </Button>
          </div>
        )}

        {tables.length > 0 && (
          <section aria-label={t("scan.pickTable")} className="mb-4 space-y-2 border-b border-dashed border-line pb-4">
            <p className="text-xs font-semibold text-ink">{t("scan.pickTable")}</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto p-0.5">
              {tables.map((table) => {
                const active = selectedTable?.id === table.id;
                return (
                  <button
                    key={table.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectTable(table)}
                    className={`min-h-[44px] rounded-xl border px-2 text-xs font-bold transition-colors cursor-pointer ${
                      active ? "border-ink bg-ink text-white" : "border-line bg-cream text-ink hover:border-ink"
                    }`}
                  >
                    {t("scan.tableChip", { n: table.number })}
                  </button>
                );
              })}
            </div>

            {selectedTable && (
              <form onSubmit={handleCodeSubmit} className="space-y-2 pt-2">
                <label htmlFor="table-access-code" className="block text-xs font-semibold text-ink">
                  {t("scan.codePrompt", { n: selectedTable.number })}
                </label>
                <input
                  id="table-access-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="one-time-code"
                  dir="ltr"
                  placeholder={t("scan.codePlaceholder")}
                  value={tableCode}
                  onChange={(e) => setTableCode(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-line px-3 text-center text-base font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-coral"
                />
                {codeError && (
                  <p role="alert" className="text-xs text-coral">
                    {errorText(codeError.raw, codeError.key)}
                  </p>
                )}
                <Button type="submit" variant="dark" disabled={joining} className="w-full min-h-[44px]">
                  {t(joining ? "scan.joining" : "scan.open")}
                </Button>
              </form>
            )}
          </section>
        )}

        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label htmlFor="manual-qr" className="block text-xs font-semibold text-ink">
            {t("scan.paste")}
          </label>
          <input
            id="manual-qr"
            dir="ltr"
            value={manualValue}
            onChange={(e) => setManualValue(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-line px-3 text-sm focus:outline-none focus:ring-2 focus:ring-coral rtl:text-right"
          />
          {manualError && (
            <p role="alert" className="text-xs text-coral">
              {t(manualError)}
            </p>
          )}
          <Button type="submit" variant="dark" className="w-full min-h-[44px]">
            {t("scan.open")}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default QrScannerModal;
