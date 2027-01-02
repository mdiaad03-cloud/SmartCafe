import { useRef, useState } from "react";

// Runs a dialog's save once at a time and keeps the dialog open on failure.
export function useSave(onSaved) {
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  // Kept as {key, raw} so switching language retranslates it.
  const [error, setError] = useState(null);

  async function save(request) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);

    try {
      await request();
      onSaved();
    } catch (err) {
      setError({ key: "admin.saveError", raw: err?.response?.data?.error });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return { saving, error, setError, save };
}
