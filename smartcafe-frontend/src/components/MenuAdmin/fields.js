export const inputClass =
  "w-full min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral";

export const secondaryButton =
  "inline-flex items-center justify-center min-h-[44px] rounded-full border border-line bg-white text-ink text-xs font-semibold px-4 cursor-pointer disabled:opacity-60";

// When editing, an English name equal to the Arabic one was only a copy of it.
export function initialNames(record) {
  const nameAr = record?.nameAr || "";
  const name = record?.name || "";
  return { nameAr, nameEn: name === nameAr ? "" : name };
}

// At least one name is required; the backend's `name` falls back to the Arabic one.
export function namesPayload({ nameAr, nameEn }) {
  const arabic = nameAr.trim();
  const english = nameEn.trim();
  return arabic || english ? { name: english || arabic, nameAr: arabic } : null;
}
