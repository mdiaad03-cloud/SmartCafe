import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { cardClass, ErrorNote, inputClass, Modal, PageHead, primaryButton, secondaryButton, TextField } from "../components/Dashboard/ui";
import { errorKey } from "../components/Dashboard/errors";
import { formatMoney } from "../components/Dashboard/format";
import { attentionList, cafeName, daysLeftText, demoLast, isDemo, MRR_GOAL, searchCafes, shortDate } from "../components/Platform/cafes";
import CredentialsDialog from "../components/Platform/CredentialsDialog";
import { LetterAvatar, PlanSelect, StatePill, StatTile, WhatsAppLink } from "../components/Platform/parts";
import PlatformHeader from "../components/Platform/PlatformHeader";
import { createCafe, getCafes, getOverview } from "../services/adminService";
import { isEmail, isPhone } from "../utils/contact";
import { autoDir } from "../utils/dir";
import { useI18n } from "../i18n";

const EMPTY = { cafeName: "", ownerName: "", phone: "", email: "", plan: "PRO" };

function problem(form) {
  if (!form.cafeName.trim()) return "own.signup.errCafe";
  if (!form.ownerName.trim()) return "own.super.errOwner";
  if (!isPhone(form.phone)) return "own.signup.errPhone";
  return isEmail(form.email) ? null : "own.signup.errEmail";
}

// onCreated gets {cafe, email, password}.
function AddCafeDialog({ onClose, onCreated }) {
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const invalid = problem(form);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onCreated(
        await createCafe({
          cafeName: form.cafeName.trim(),
          ownerName: form.ownerName.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          plan: form.plan,
        })
      );
    } catch (err) {
      setError(errorKey(err, "own.super.actionError"));
      setSaving(false);
    }
  }

  return (
    <Modal title={t("own.super.add")} onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label={t("own.signup.cafe")} value={form.cafeName} dir={autoDir(form.cafeName)} maxLength={80} autoComplete="off" onChange={set("cafeName")} />
        <TextField label={t("own.super.ownerName")} value={form.ownerName} dir={autoDir(form.ownerName)} maxLength={80} autoComplete="off" onChange={set("ownerName")} />
        <TextField label={t("own.signup.phone")} type="tel" inputMode="tel" dir="ltr" autoComplete="off" maxLength={20} value={form.phone} onChange={set("phone")} />
        <TextField label={t("own.auth.email")} type="email" dir="ltr" autoComplete="off" value={form.email} onChange={set("email")} />
        <PlanSelect value={form.plan} help={t("own.super.trialNote")} onChange={(plan) => setForm({ ...form, plan })} />
        <ErrorNote>{error && t(error)}</ErrorNote>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButton}>{t("own.cancelBtn")}</button>
          <button type="submit" disabled={saving} className={primaryButton}>{t(saving ? "own.saving" : "own.super.add")}</button>
        </div>
      </form>
    </Modal>
  );
}

function Overview({ data }) {
  const { t } = useI18n();
  const money = (value) => `${formatMoney(value)} ${t("own.egp")}`;
  const mrr = data.mrr || 0;
  const share = Math.min(100, Math.round((mrr / MRR_GOAL) * 100));
  const goal = t("own.super.goal", { goal: formatMoney(MRR_GOAL) });

  return (
    <div className="mb-8 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t("own.super.mrr")} value={money(mrr)} />
        <StatTile label={t("own.super.month")} value={money(data.revenueThisMonth)} />
        <StatTile label={t("own.super.ordersToday")} value={data.ordersToday ?? 0}>
          {t("own.super.cafeSales")}: {money(data.revenueToday)}
        </StatTile>
        <StatTile label={t("own.super.paying")} value={data.paying ?? 0}>{t("own.super.inTrial", { n: data.trials ?? 0 })}</StatTile>
      </div>
      <div>
        <div className="flex flex-wrap justify-between gap-x-4 text-xs text-muted">
          <span>{goal}</span>
          <span>
            {share}% · {mrr >= MRR_GOAL ? t("own.super.goalDone") : t("own.super.goalLeft", { n: formatMoney(MRR_GOAL - mrr) })}
          </span>
        </div>
        <div role="progressbar" aria-label={goal} aria-valuemin={0} aria-valuemax={100} aria-valuenow={share} className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-coral" style={{ width: `${share}%` }} />
        </div>
      </div>
    </div>
  );
}

function AttentionList({ cafes }) {
  const { t, lang } = useI18n();
  const rows = attentionList(cafes);
  if (!rows.length) return null;

  return (
    <section aria-labelledby="attention-title" className="mb-8">
      <h2 id="attention-title" className="mb-2 font-display text-lg font-extrabold text-ink">{t("own.super.attention")}</h2>
      <ul className="overflow-hidden rounded-[24px] border border-line bg-white">
        {rows.map(({ cafe, reason }) => (
          <li key={cafe.id} className="border-t border-line first:border-t-0">
            <Link to={`/super/cafes/${cafe.id}`} className="flex min-h-[48px] flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-sm text-ink hover:bg-cream sm:px-5">
              <bdi className="min-w-0 break-words font-semibold">{cafeName(cafe, lang)}</bdi>
              <span className="flex items-center gap-2 text-xs">
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${reason.dot}`} />
                {t(...reason.text)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CafeCard({ cafe }) {
  const { t, lang } = useI18n();
  const name = cafeName(cafe, lang);
  const days = daysLeftText(cafe);
  const numbers = [
    ["own.super.ordersToday", cafe.ordersToday ?? 0],
    ["own.super.salesToday", `${formatMoney(cafe.revenueToday)} ${t("own.egp")}`],
  ];

  return (
    <li className={`${cardClass} flex flex-col gap-4`}>
      <div className="flex items-start gap-3">
        <LetterAvatar text={name} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-extrabold text-ink break-words"><bdi>{name}</bdi></h3>
          {cafe.ownerName && <p className="text-xs text-muted break-words"><bdi>{cafe.ownerName}</bdi></p>}
        </div>
        <StatePill cafe={cafe} />
      </div>
      <dl className="grid grid-cols-2 gap-3">
        {numbers.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{t(label)}</dt>
            <dd className="font-display text-xl font-extrabold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">
        {days && <><span className="font-bold text-ink">{t(...days)}</span> · </>}
        {cafe.lastOrderAt ? t("own.super.lastOrder", { date: shortDate(cafe.lastOrderAt) }) : t("own.super.noOrders")}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        <Link to={`/super/cafes/${cafe.id}`} aria-label={t("own.super.followName", { name })} className={primaryButton}>{t("own.super.follow")}</Link>
        <WhatsAppLink cafe={cafe} />
      </div>
    </li>
  );
}

function SuperPage() {
  const { t } = useI18n();
  const [overview, setOverview] = useState(null);
  const [cafes, setCafes] = useState(null);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  // {cafe, email, password} of a cafe added just now; gone once the dialog is closed.
  const [credentials, setCredentials] = useState(null);

  const load = useCallback(async (signal) => {
    setFailed(false);
    try {
      const [totals, list] = await Promise.all([getOverview(signal), getCafes("", signal)]);
      if (signal?.aborted) return;
      setOverview(totals);
      setCafes(list);
    } catch {
      if (!signal?.aborted) setFailed(true);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const shown = demoLast(searchCafes(cafes || [], query));
  const addButton = (
    <button type="button" onClick={() => setAdding(true)} className={primaryButton}>{t("own.super.add")}</button>
  );

  return (
    <div className="container max-md:!px-4 pt-4 pb-12">
      <PlatformHeader />
      <PageHead
        title={t("own.super.title")}
        subtitle={overview && t("own.super.totals", { cafes: overview.cafes, expired: overview.expired, suspended: overview.suspended, signups: overview.signupsThisMonth })}
      >
        {addButton}
      </PageHead>

      {failed && (
        <div className="mb-4">
          <ErrorNote>{t("own.super.loadError")}</ErrorNote>
          <button type="button" onClick={() => load()} className={secondaryButton}>{t("own.retry")}</button>
        </div>
      )}
      {!cafes && !failed && <p role="status" className="text-sm text-muted">{t("own.loading")}</p>}
      {overview && <Overview data={overview} />}

      {cafes && (
        <>
          <AttentionList cafes={cafes} />
          {!cafes.some((cafe) => !isDemo(cafe)) && (
            <div className={`${cardClass} mb-6 flex flex-col items-center gap-4 !py-8 text-center`}>
              <p className="text-sm text-ink">{t("own.super.empty")}</p>
              {addButton}
            </div>
          )}
          {cafes.length > 0 && (
            <>
              <input
                type="search"
                value={query}
                dir={autoDir(query)}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("own.super.search")}
                aria-label={t("own.super.search")}
                className={`${inputClass} mb-4 sm:max-w-sm`}
              />
              {shown.length === 0 && <p role="status" className="py-6 text-sm text-muted">{t("own.super.noMatch")}</p>}
              <h2 className="sr-only">{t("own.super.allCafes")}</h2>
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {shown.map((cafe) => (
                  <CafeCard key={cafe.id} cafe={cafe} />
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {adding && (
        <AddCafeDialog
          onClose={() => setAdding(false)}
          onCreated={(created) => {
            setAdding(false);
            setCredentials(created);
            load();
          }}
        />
      )}
      {credentials && <CredentialsDialog {...credentials} onDone={() => setCredentials(null)} />}
    </div>
  );
}

export default SuperPage;
