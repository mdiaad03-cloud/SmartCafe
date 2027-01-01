import { useState } from "react";
import { darkButton, ErrorNote, inputClass, Modal, primaryButton, secondaryButton } from "./ui";
import { useI18n } from "../../i18n";
import { autoDir } from "../../utils/dir";
import { formatMoney } from "./format";

export const METHODS = ["CASH", "CARD", "WALLET", "INSTAPAY"];
const REASONS = ["r1", "r2", "r3", "r4", "other"];

export function PayDialog({ order, onConfirm, onClose }) {
  const { t } = useI18n();
  const [method, setMethod] = useState(order.paymentMethod || "CASH");

  return (
    <Modal title={t("own.pay.title", { n: order.number ?? order.id })} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm(method);
        }}
        className="space-y-4"
      >
        <fieldset>
          <legend className="text-xs font-semibold text-ink mb-2">{t("own.pay.choose")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {METHODS.map((value) => (
              <label
                key={value}
                className={`flex items-center gap-2 min-h-[52px] rounded-2xl border px-3 text-sm font-semibold cursor-pointer ${
                  method === value ? "border-ink bg-sand" : "border-line bg-white"
                }`}
              >
                <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} className="accent-coral" />
                {t(`own.method.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("own.cancelBtn")}
          </button>
          <button type="submit" className={darkButton}>
            {t("own.pay.submit", { amount: formatMoney(order.total) })}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function CancelDialog({ order, onConfirm, onClose }) {
  const { t } = useI18n();
  const [choice, setChoice] = useState("");
  const [text, setText] = useState("");
  const [missing, setMissing] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    const picked = choice && choice !== "other" ? t(`own.cancel.${choice}`) : "";
    const reason = [picked, text.trim()].filter(Boolean).join(" - ");
    if (!reason) {
      setMissing(true);
      return;
    }
    onConfirm(reason);
  }

  return (
    <Modal title={t("own.cancel.title", { n: order.number ?? order.id })} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <fieldset>
          <legend className="text-xs font-semibold text-ink mb-2">{t("own.cancel.why")}</legend>
          <div className="grid gap-2">
            {REASONS.map((value) => (
              <label
                key={value}
                className={`flex items-center gap-3 min-h-[44px] rounded-xl border px-3 text-sm cursor-pointer ${
                  choice === value ? "border-ink bg-sand" : "border-line"
                }`}
              >
                <input type="radio" name="reason" checked={choice === value} onChange={() => setChoice(value)} className="accent-coral" />
                {t(`own.cancel.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-xs font-semibold text-ink">
          {t("own.cancel.text")}
          <input value={text} dir={autoDir(text)} maxLength={150} onChange={(e) => setText(e.target.value)} className={`${inputClass} mt-1 font-normal`} />
        </label>
        <ErrorNote>{missing && t("own.cancel.need")}</ErrorNote>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t("own.cancelBtn")}
          </button>
          <button type="submit" className={primaryButton}>
            {t("own.cancel.submit")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
