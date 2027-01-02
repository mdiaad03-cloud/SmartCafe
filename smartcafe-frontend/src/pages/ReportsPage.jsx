import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BarChart from "../components/Dashboard/BarChart";
import { useDashboard } from "../components/Dashboard/context";
import { errorKey, needsUpgrade } from "../components/Dashboard/errors";
import { businessDate, formatMoney } from "../components/Dashboard/format";
import { change, daySeries, hourSeries, presetRange, PRESETS, summaryText, validRange } from "../components/Dashboard/reportData";
import { cardClass, darkButton, ErrorNote, PageHead, primaryButton, secondaryButton, TextField, UpgradeCard } from "../components/Dashboard/ui";
import { getOrdersCsv, getSummary } from "../services/reportService";
import { dayMonthYear } from "../utils/date";
import { useI18n } from "../i18n";

function Tile({ label, value, note, trend }) {
  const { t } = useI18n();
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display text-xl sm:text-2xl font-extrabold text-ink mt-1">{value}</p>
      {trend !== undefined && (
        <p className="text-xs text-ink mt-1">
          {trend === null ? (
            t("own.rep.noPrevious")
          ) : (
            <>
              <span aria-hidden="true">{trend > 0 ? "▲ " : trend < 0 ? "▼ " : ""}</span>
              {t(trend > 0 ? "own.rep.up" : trend < 0 ? "own.rep.down" : "own.rep.same", { n: Math.abs(trend) })}
            </>
          )}
        </p>
      )}
      {note && <p className="text-xs text-muted mt-1">{note}</p>}
    </div>
  );
}

function Summary({ report }) {
  const { t, itemName } = useI18n();
  const egp = t("own.egp");
  const money = (value) => `${formatMoney(value)} ${egp}`;
  const hours = hourSeries(report.byHour);
  const methodTotal = Math.max(1, ...(report.byMethod || []).map((m) => m.total));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 [&>:first-child]:col-span-2">
        <Tile label={t("own.rep.revenue")} value={money(report.revenue)} trend={change(report.revenue, report.previous?.revenue)} />
        {typeof report.profit === "number" ? (
          <Tile label={t("own.rep.profit")} value={money(report.profit)} note={report.uncostedCount > 0 && t("own.rep.uncosted", { n: report.uncostedCount })} />
        ) : (
          <Tile
            label={t("own.rep.profit")}
            value="-"
            note={<Link to="/dashboard/menu" className="inline-flex items-center min-h-[44px] underline">{t("own.rep.addCosts")}</Link>}
          />
        )}
        <Tile label={t("own.rep.orders")} value={report.ordersCount} trend={change(report.ordersCount, report.previous?.ordersCount)} />
        <Tile label={t("own.rep.average")} value={money(report.averageOrder)} />
        <Tile label={t("own.rep.unpaid")} value={money(report.unpaidTotal)} />
        <Tile label={t("own.rep.service")} value={money(report.serviceTotal)} />
        <Tile label={t("own.rep.cancelled")} value={report.cancelledCount} note={money(report.cancelledTotal)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        {report.from !== report.to && (
          <section className={cardClass}>
            <BarChart title={t("own.rep.byDay")} data={daySeries(report)} head={[t("own.rep.date"), t("own.rep.amount")]} unit={egp} />
          </section>
        )}
        <section className={`${cardClass} ${report.from === report.to ? "lg:col-span-2" : ""}`}>
          {hours.length ? (
            <BarChart title={t("own.rep.byHour")} data={hours} head={[t("own.rep.hour"), t("own.rep.count")]} />
          ) : (
            <>
              <h2 className="font-display text-base font-extrabold text-ink">{t("own.rep.byHour")}</h2>
              <p className="text-sm text-muted">{t("own.rep.none")}</p>
            </>
          )}
        </section>

        <section className={cardClass}>
          <h2 className="font-display text-base font-extrabold text-ink mb-2">{t("own.rep.top")}</h2>
          {report.topItems?.length ? (
            <table className="w-full text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className="text-start font-semibold py-1">{t("own.rep.item")}</th>
                  <th scope="col" className="text-end font-semibold py-1">{t("own.rep.quantity")}</th>
                  <th scope="col" className="text-end font-semibold py-1">{t("own.rep.amount")}</th>
                </tr>
              </thead>
              <tbody>
                {report.topItems.map((item) => (
                  <tr key={item.name} className="border-t border-dashed border-line">
                    <th scope="row" className="text-start font-semibold text-ink py-2"><bdi>{itemName(item)}</bdi></th>
                    <td className="text-end">{item.quantity}</td>
                    <td className="text-end whitespace-nowrap">{money(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-muted">{t("own.rep.none")}</p>
          )}
        </section>

        <section className={cardClass}>
          <h2 className="font-display text-base font-extrabold text-ink mb-2">{t("own.rep.methods")}</h2>
          {report.byMethod?.length ? (
            <ul className="space-y-3">
              {report.byMethod.map((m) => (
                <li key={m.method}>
                  <div className="flex justify-between gap-3 text-sm text-ink">
                    <span className="font-semibold">{t(`own.method.${m.method}`)} <span className="text-muted">({m.count})</span></span>
                    <span>{money(m.total)}</span>
                  </div>
                  <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-cream">
                    <div className="h-2 rounded-full bg-coral" style={{ width: `${(m.total / methodTotal) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{t("own.rep.none")}</p>
          )}
        </section>
      </div>

      <section className={cardClass}>
        <h2 className="font-display text-base font-extrabold text-ink mb-2">{t("own.rep.cancellations")}</h2>
        {report.cancellations?.length ? (
          <ul>
            {report.cancellations.map((c) => (
              <li key={`${c.date}-${c.number}`} className="flex flex-wrap justify-between gap-2 border-t border-dashed border-line py-2 text-sm text-ink">
                <div className="min-w-0">
                  <p className="font-semibold">{t("own.rep.cancelRow", { number: c.number, date: dayMonthYear(c.date) })}</p>
                  <p className="text-xs text-muted">
                    <bdi>{t("own.rep.byWhom", { name: c.by || "-" })}</bdi> · <bdi>{t("own.rep.reason", { reason: c.reason || "-" })}</bdi>
                  </p>
                </div>
                <span className="font-semibold whitespace-nowrap">{money(c.total)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t("own.rep.none")}</p>
        )}
      </section>
    </div>
  );
}

function ReportsPage() {
  const { t, lang } = useI18n();
  const { cafe } = useDashboard();
  const [preset, setPreset] = useState("today");
  const [custom, setCustom] = useState(() => ({ from: businessDate(), to: businessDate() }));
  const [range, setRange] = useState(() => presetRange("today", businessDate()));
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [upgrade, setUpgrade] = useState(false);
  const [badRange, setBadRange] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setReport(null);
    setError(null);
    getSummary(range.from, range.to, controller.signal)
      .then((data) => !controller.signal.aborted && setReport(data))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (needsUpgrade(err)) setUpgrade(true);
        else setError(errorKey(err, "own.rep.loadError"));
      });
    return () => controller.abort();
  }, [range]);

  function choose(next) {
    setPreset(next);
    setBadRange(false);
    if (next !== "custom") setRange(presetRange(next, businessDate()));
  }

  function showCustom(event) {
    event.preventDefault();
    if (!validRange(custom.from, custom.to)) {
      setBadRange(true);
      return;
    }
    setBadRange(false);
    setRange({ ...custom });
  }

  async function download() {
    setDownloading(true);
    setError(null);
    try {
      const blob = await getOrdersCsv(range.from, range.to);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `orders-${range.from}-${range.to}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorKey(err, "own.rep.csvError"));
    } finally {
      setDownloading(false);
    }
  }

  const cafeName = cafe ? cafe.nameAr || cafe.name : "";

  if (upgrade) {
    return (
      <div>
        <PageHead title={t("own.rep.title")} />
        <UpgradeCard cafeName={(lang === "ar" ? cafeName : cafe?.name) || ""} />
      </div>
    );
  }

  return (
    <div>
      <PageHead title={t("own.rep.title")} subtitle={t("own.rep.note")} />
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label={t("own.rep.period")}>
        {PRESETS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={preset === value}
            onClick={() => choose(value)}
            className={`${preset === value ? darkButton : secondaryButton}`}
          >
            {t(`own.rep.${value}`)}
          </button>
        ))}
      </div>

      {preset === "custom" && (
        <form onSubmit={showCustom} noValidate className="flex flex-wrap items-end gap-3 mb-4">
          <TextField label={t("own.rep.from")} type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          <TextField label={t("own.rep.to")} type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          <button type="submit" className={primaryButton}>{t("own.rep.show")}</button>
        </form>
      )}
      <ErrorNote>{badRange && t("own.rep.badRange")}</ErrorNote>
      <ErrorNote>{error && t(error)}</ErrorNote>

      {report && (
        <>
          <div className="flex flex-wrap gap-2 mb-4">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(summaryText(report, cafeName))}`}
              target="_blank"
              rel="noreferrer"
              className={darkButton}
            >
              {t("own.rep.share")}
            </a>
            <button type="button" onClick={download} disabled={downloading} className={secondaryButton}>
              {t("own.rep.csv")}
            </button>
          </div>
          <Summary report={report} />
        </>
      )}
      {!report && !error && <p className="text-sm text-muted">{t("own.loading")}</p>}
    </div>
  );
}

export default ReportsPage;
