import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import Button from "../ui/Button";
import { extractQrToken } from "../../utils/qr";
import { useI18n } from "../../i18n";

// Lets a guest scan a table QR with the camera, or paste the link by hand.
function QrScannerModal({ isOpen, onClose, onResult }) {
  const { t } = useI18n();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const onResultRef = useRef(onResult);
  const [cameraError, setCameraError] = useState("");
  const [manualValue, setManualValue] = useState("");
  const [manualError, setManualError] = useState("");

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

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
      <div role="dialog" aria-modal="true" aria-label={t("scan.dialog")} className="w-full max-w-md rounded-[28px] bg-white p-5 shadow-lg">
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
