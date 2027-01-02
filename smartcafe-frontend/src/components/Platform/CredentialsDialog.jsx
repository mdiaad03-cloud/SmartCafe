import { useEffect, useRef, useState } from "react";
import { ErrorNote, Modal, primaryButton, secondaryButton } from "../Dashboard/ui";
import { waLink } from "../Dashboard/format";
import { useI18n } from "../../i18n";
import { cafeName } from "./cafes";

const keepOpen = () => {};

// The password exists only in the props of this dialog: it is shown once and never stored,
// so Escape does not close it, only the button does.
function CredentialsDialog({ cafe, email, password, onDone }) {
  const { t, lang } = useI18n();
  const [copied, setCopied] = useState(null);
  const copyButton = useRef(null);
  const name = cafeName(cafe, lang);
  const loginUrl = `${window.location.origin}/login`;
  const message = t("own.super.credMessage", { name, url: loginUrl, email, password });

  useEffect(() => copyButton.current.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const rows = [
    ["own.auth.email", email, "text-sm"],
    ["own.super.password", password, "text-xl font-bold tracking-wide"],
    ["own.super.loginUrl", loginUrl, "text-sm"],
  ];

  return (
    <Modal title={t("own.super.credTitle", { name })} onClose={keepOpen}>
      <dl className="space-y-3 rounded-2xl bg-cream p-4">
        {rows.map(([label, value, style]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{t(label)}</dt>
            <dd className={`break-all font-mono text-ink select-all ${style}`}><bdi dir="ltr">{value}</bdi></dd>
          </div>
        ))}
      </dl>
      <p className="my-4 rounded-xl bg-sand px-3 py-2 text-sm leading-6 text-ink">{t("own.super.credWarning")}</p>
      <ErrorNote>{copied === false && t("own.super.copyFailed")}</ErrorNote>
      <div className="flex flex-wrap gap-2">
        <button ref={copyButton} type="button" onClick={copy} className={primaryButton}>
          <span aria-live="polite">{t(copied ? "own.super.credCopied" : "own.super.credCopy")}</span>
        </button>
        {cafe.phone && (
          <a href={waLink(cafe.phone, message)} target="_blank" rel="noreferrer" className={secondaryButton}>
            {t("own.super.credSend")}
          </a>
        )}
        <button type="button" onClick={onDone} className={`${secondaryButton} ms-auto`}>{t("own.super.credDone")}</button>
      </div>
    </Modal>
  );
}

export default CredentialsDialog;
