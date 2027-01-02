import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import BarChart from "../components/Dashboard/BarChart";
import { cardClass, ConfirmDialog, ErrorNote, primaryButton, secondaryButton, TextField } from "../components/Dashboard/ui";
import { errorKey } from "../components/Dashboard/errors";
import { cairoDateTime, formatMoney } from "../components/Dashboard/format";
import { cafeName, hasOwner, isDemo, shortDate } from "../components/Platform/cafes";
import CredentialsDialog from "../components/Platform/CredentialsDialog";
import { StatePill, StatTile, WhatsAppLink } from "../components/Platform/parts";
import PlatformHeader from "../components/Platform/PlatformHeader";
import SubscriptionCard from "../components/Platform/SubscriptionCard";
import { enterCafe, getActivity, getCafes, getSupportEntries, giveOwnerAccess } from "../services/adminService";
import { startSupport } from "../services/authService";
import { isEmail } from "../utils/contact";
import { autoDir } from "../utils/dir";
import { useI18n } from "../i18n";

const titleClass = "mb-2 font-display text-base font-extrabold text-ink";

// What the cafe did today and lately. It loads on its own, so a failure here leaves the rest usable.
function ActivitySection({ cafeId }) {
  const { t, itemName } = useI18n();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getActivity(cafeId, controller.signal)
      .then(setData)
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [cafeId, attempt]);

  if (failed) {
    return (
      <div className={cardClass}>
        <ErrorNote>{t("own.super.activityError")}</ErrorNote>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
          className={secondaryButton}
        >
          {t("own.retry")}
        </button>
      </div>
    );
  }
  if (!data) return <p role="status" className="text-sm text-muted">{t("own.loading")}</p>;

  const days = (data.days || []).map((d) => ({ label: d.date.slice(8), name: shortDate(d.date), value: d.revenue }));
  const items = data.topItems || [];

  return (
    <>
      <section aria-labelledby="today-title">
        <h2 id="today-title" className={titleClass}>{t("own.rep.today")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={t("own.super.sales")} value={`${formatMoney(data.today?.revenue)} ${t("own.egp")}`} />
          <StatTile label={t("own.super.orders")} value={data.today?.orders ?? 0} />
          <StatTile label={t("own.super.cancelled")} value={data.cancelledToday ?? 0} />
          <StatTile label={t("own.super.unpaid")} value={`${formatMoney(data.unpaidToday)} ${t("own.egp")}`} />
        </div>
      </section>

      <section className={cardClass}>
        {days.some((d) => d.value > 0) ? (
          <BarChart title={t("own.super.days14")} data={days} head={[t("own.rep.date"), t("own.rep.amount")]} unit={t("own.egp")} />
        ) : (
          <>
            <h2 className={titleClass}>{t("own.super.days14")}</h2>
            <p className="text-sm text-muted">{t("own.super.noSales")}</p>
          </>
        )}
      </section>

      <section aria-labelledby="top-title" className={cardClass}>
        <h2 id="top-title" className={titleClass}>{t("own.super.top30")}</h2>
        {items.length ? (
          <ol>
            {items.map((item) => (
              <li key={item.name} className="flex justify-between gap-3 border-t border-dashed border-line py-2 text-sm text-ink first:border-t-0">
                <bdi className="min-w-0 break-words font-semibold">{itemName(item)}</bdi>
                <span>{item.quantity}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">{t("own.super.noOrders")}</p>
        )}
      </section>
    </>
  );
}

// A new password for the owner, or an account when the cafe has none. onAccess gets {email, password}.
function OwnerCard({ cafe, onAccess }) {
  const { t, lang } = useI18n();
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function send(payload) {
    setBusy(true);
    setError(null);
    try {
      const access = await giveOwnerAccess(cafe.id, payload);
      setAsking(false);
      onAccess(access);
    } catch (err) {
      setError(errorKey(err, "own.super.actionError"));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!ownerName.trim() || !isEmail(email)) {
      setError(ownerName.trim() ? "own.signup.errEmail" : "own.super.errOwner");
      return;
    }
    send({ ownerName: ownerName.trim(), email: email.trim() });
  }

  return (
    <section aria-labelledby="owner-title" className={`${cardClass} space-y-3`}>
      <h2 id="owner-title" className="font-display text-lg font-extrabold text-ink">{t("own.super.ownerAccount")}</h2>
      {hasOwner(cafe) ? (
        <>
          <p className="text-sm text-muted">{t("own.super.resetHelp")}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAsking(true);
            }}
            className={secondaryButton}
          >
            {t("own.super.reset")}
          </button>
        </>
      ) : (
        <form onSubmit={handleSubmit} noValidate aria-labelledby="owner-title" className="space-y-4">
          <p className="text-sm text-muted">{t("own.super.ownerMissing")}</p>
          <TextField label={t("own.super.ownerName")} value={ownerName} dir={autoDir(ownerName)} maxLength={80} autoComplete="off" onChange={(e) => setOwnerName(e.target.value)} />
          <TextField label={t("own.auth.email")} type="email" dir="ltr" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
          <ErrorNote>{error && t(error)}</ErrorNote>
          <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>{t(busy ? "own.saving" : "own.super.createOwner")}</button>
        </form>
      )}
      {asking && (
        <ConfirmDialog
          title={t("own.super.reset")}
          text={t("own.super.resetConfirm", { name: cafeName(cafe, lang) })}
          busy={busy}
          error={error && t(error)}
          onClose={() => setAsking(false)}
          onConfirm={() => send({})}
        />
      )}
    </section>
  );
}

function SupportCard({ cafeId }) {
  const { t } = useI18n();
  const [entries, setEntries] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getSupportEntries(cafeId, controller.signal)
      .then(setEntries)
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [cafeId]);

  return (
    <section aria-labelledby="support-title" className={`${cardClass} space-y-2`}>
      <h2 id="support-title" className="font-display text-base font-extrabold text-ink">{t("own.support.title")}</h2>
      <p className="text-sm text-muted">{t("own.support.note")}</p>
      {failed ? (
        <ErrorNote>{t("own.super.loadError")}</ErrorNote>
      ) : !entries ? (
        <p role="status" className="text-sm text-muted">{t("own.loading")}</p>
      ) : entries.length ? (
        <ul>
          {entries.map((entry) => (
            <li key={entry.id} className="border-t border-dashed border-line py-2 text-sm text-ink first:border-t-0">
              <bdi dir="ltr">{cairoDateTime(entry.createdAt)}</bdi>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink">{t("own.support.empty")}</p>
      )}
    </section>
  );
}

function CafeHead({ cafe }) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState(null);

  async function enter() {
    setEntering(true);
    setError(null);
    try {
      startSupport(await enterCafe(cafe.id));
      navigate("/dashboard");
    } catch (err) {
      setError(errorKey(err, "own.super.actionError"));
      setEntering(false);
    }
  }

  const contact = [
    cafe.ownerName && <bdi key="name">{cafe.ownerName}</bdi>,
    cafe.phone && <bdi key="phone" dir="ltr">{cafe.phone}</bdi>,
    cafe.ownerEmail && <bdi key="email" dir="ltr" className="break-all">{cafe.ownerEmail}</bdi>,
  ].filter(Boolean);

  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-extrabold text-ink break-words"><bdi>{cafeName(cafe, lang)}</bdi></h1>
          <StatePill cafe={cafe} />
        </div>
        {contact.length > 0 && <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{contact}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {!isDemo(cafe) && (
          <button type="button" onClick={enter} disabled={entering} className={primaryButton}>
            {t(entering ? "own.loading" : "own.support.enter")}
          </button>
        )}
        <a href={`/c/${encodeURIComponent(cafe.slug)}`} target="_blank" rel="noreferrer" className={secondaryButton}>{t("own.super.openMenu")}</a>
        <WhatsAppLink cafe={cafe} />
      </div>
      {error && (
        <div className="w-full">
          <ErrorNote>{t(error)}</ErrorNote>
        </div>
      )}
    </div>
  );
}

function SuperCafePage() {
  const { id } = useParams();
  const { t } = useI18n();
  const [cafes, setCafes] = useState(null);
  const [failed, setFailed] = useState(false);
  // {email, password} made just now; gone once the dialog is closed.
  const [access, setAccess] = useState(null);

  const load = useCallback(async (signal) => {
    setFailed(false);
    try {
      const list = await getCafes("", signal);
      if (!signal?.aborted) setCafes(list);
    } catch {
      if (!signal?.aborted) setFailed(true);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const cafe = cafes?.find((c) => String(c.id) === id);

  return (
    <div className="container max-md:!px-4 pt-4 pb-12">
      <PlatformHeader />
      <Link to="/super" className="mb-2 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-ink underline">
        <span aria-hidden="true" className="rtl:-scale-x-100">←</span>
        {t("own.super.allCafes")}
      </Link>
      {failed && (
        <div className="mb-4">
          <ErrorNote>{t("own.super.loadError")}</ErrorNote>
          <button type="button" onClick={() => load()} className={secondaryButton}>{t("own.retry")}</button>
        </div>
      )}
      {!cafes && !failed && <p role="status" className="text-sm text-muted">{t("own.loading")}</p>}
      {cafes && !cafe && <h1 className="font-display text-xl font-extrabold text-ink">{t("own.super.notFound")}</h1>}
      {cafe && (
        <>
          <CafeHead key={cafe.id} cafe={cafe} />
          <div className={isDemo(cafe) ? "" : "grid items-start gap-6 lg:grid-cols-3"}>
            <div className="min-w-0 space-y-6 lg:col-span-2">
              <ActivitySection key={cafe.id} cafeId={cafe.id} />
            </div>
            {!isDemo(cafe) && (
              <div className="min-w-0 space-y-6">
                <SubscriptionCard cafe={cafe} onChanged={load} />
                <OwnerCard
                  cafe={cafe}
                  onAccess={(next) => {
                    setAccess(next);
                    load();
                  }}
                />
                <SupportCard key={cafe.id} cafeId={cafe.id} />
              </div>
            )}
          </div>
          {access && <CredentialsDialog cafe={cafe} email={access.email} password={access.password} onDone={() => setAccess(null)} />}
        </>
      )}
    </div>
  );
}

export default SuperCafePage;
