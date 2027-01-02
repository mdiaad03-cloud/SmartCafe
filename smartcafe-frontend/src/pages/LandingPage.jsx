import { Link } from "react-router-dom";
import { supportLink } from "../components/Dashboard/format";
import HeroMock from "../components/Site/HeroMock";
import { useI18n } from "../i18n";

const MOTION = `
@media (prefers-reduced-motion: no-preference) {
  .land-ticket { animation: ticket-in 700ms cubic-bezier(.2,.8,.2,1) 350ms both; }
}
@keyframes ticket-in { from { opacity: 0; transform: translateY(-28px) rotate(-2deg); } }
`;

const cta = "inline-flex items-center justify-center min-h-[52px] rounded-full px-7 text-base font-bold";
const section = "container max-md:!px-4 py-14 md:py-20";
const split = `${section} grid gap-8 lg:grid-cols-[1fr_2fr] lg:items-start`;
const heading = "font-display text-3xl md:text-4xl font-extrabold text-ink leading-tight";

function Price({ plan, price, children, dark }) {
  const { t } = useI18n();
  return (
    <article className={`flex flex-col rounded-[28px] border-2 border-ink p-6 ${dark ? "bg-ink text-white" : "bg-white text-ink"}`}>
      <h3 className="font-display text-xl font-extrabold">{t(plan)}</h3>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-5xl font-extrabold">{price}</span>
        <span className={`text-sm ${dark ? "text-white/70" : "text-muted"}`}>{t("own.land.perMonth")}</span>
      </p>
      {children}
      <Link to="/signup" className={`${cta} mt-6 ${dark ? "bg-brand text-ink" : "bg-coral text-white"}`}>
        {t("own.site.cta")}
      </Link>
    </article>
  );
}

function Lines({ keys, dark }) {
  const { t } = useI18n();
  return (
    <ul className="mt-3 flex-1">
      {keys.map((key) => (
        <li key={key} className={`border-b border-dashed py-2.5 text-sm font-semibold ${dark ? "border-white/25" : "border-line"}`}>
          {t(`own.land.${key}`)}
        </li>
      ))}
    </ul>
  );
}

function LandingPage() {
  const { t } = useI18n();
  const sales = supportLink(t("own.site.salesMessage"));

  return (
    <>
      <style>{MOTION}</style>

      <div className="overflow-x-clip">
        <div className="container max-md:!px-4 grid gap-12 py-10 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <h1 className="font-display font-extrabold text-ink text-[2.15rem] leading-[1.35] md:text-5xl md:leading-[1.3] text-balance">
              {t("own.land.title1")}{" "}
              <span className="whitespace-nowrap shadow-[inset_0_-0.38em_0_var(--color-brand)]">{t("own.land.titleMark")}</span>
              <span className="mt-3 block text-[0.68em] leading-normal text-ink/75">{t("own.land.title2")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base md:text-lg text-ink/80">{t("own.land.sub")}</p>
            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <Link to="/signup" className={`${cta} bg-coral text-white`}>{t("own.site.cta")}</Link>
              <Link to="/c/demo" className={`${cta} border-2 border-ink text-ink`}>{t("own.site.demo")}</Link>
            </div>
            {sales && <a href={sales} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4">{t("own.site.sales")}</a>}
          </div>
          <HeroMock />
        </div>
      </div>

      <section aria-labelledby="land-pain" className="bg-white border-y border-line">
        <div className={section}>
          <h2 id="land-pain" className={heading}>{t("own.land.painTitle")}</h2>
          <dl className="mt-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="grid gap-2 border-t-2 border-dashed border-line py-6 md:grid-cols-[1fr_1.3fr] md:items-baseline md:gap-10">
                <dt className="text-base md:text-lg text-muted">{t(`own.land.pain${n}`)}</dt>
                <dd className="font-display text-xl md:text-2xl font-extrabold text-ink border-s-4 border-coral ps-4">{t(`own.land.answer${n}`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="land-steps" className={section}>
        <h2 id="land-steps" className={heading}>{t("own.land.stepsTitle")}</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex gap-4 md:block">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="shrink-0 w-14 h-14 rounded-full border-2 border-ink bg-brand font-display text-2xl font-extrabold text-ink flex items-center justify-center">
                  {n}
                </span>
                {n < 3 && <span aria-hidden="true" className="hidden md:block flex-1 border-t-2 border-dashed border-ink/25" />}
              </div>
              <div className="md:mt-4">
                <h3 className="font-display text-lg font-extrabold text-ink">{t(`own.land.step${n}`)}</h3>
                <p className="mt-1 text-sm text-muted">{t(`own.land.step${n}Text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="land-price" className="bg-sand">
        <div className={split}>
          <div className="flex flex-wrap items-center justify-between gap-4 lg:flex-col lg:items-start">
            <h2 id="land-price" className={heading}>{t("own.land.priceTitle")}</h2>
            <p className="-rotate-2 rounded-xl border-2 border-dashed border-coral bg-white px-4 py-2 text-sm font-extrabold text-ink">{t("own.land.priceNote")}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <Price plan="own.land.basic" price="299">
              <Lines keys={["b1", "b2", "b3", "b4", "b5", "b6"]} />
            </Price>
            <Price plan="own.land.pro" price="599" dark>
              <p className="mt-3 text-sm text-brand font-bold">{t("own.land.proAll")}</p>
              <Lines keys={["pr1", "pr2", "pr3"]} dark />
            </Price>
          </div>
        </div>
      </section>

      <section aria-labelledby="land-faq" className={split}>
        <h2 id="land-faq" className={heading}>{t("own.land.faqTitle")}</h2>
        <div>
          {[1, 2, 3, 4, 5].map((n) => (
            <details key={n} className="group border-b border-line">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 py-2 text-base font-bold text-ink">
                {t(`own.land.q${n}`)}
                <span aria-hidden="true" className="text-2xl text-coral group-open:rotate-45 motion-safe:transition-transform">+</span>
              </summary>
              <p className="pb-4 text-sm text-ink/80">{t(`own.land.a${n}`)}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="land-final" className="container max-md:!px-4 pb-14 md:pb-20">
        <div className="rounded-[32px] bg-brand px-6 py-10 md:px-12 md:py-14 text-center">
          <h2 id="land-final" className={heading}>{t("own.land.finalTitle")}</h2>
          <p className="mt-3 text-base text-ink">{t("own.land.finalText")}</p>
          <Link to="/signup" className={`${cta} mt-6 bg-ink text-white`}>{t("own.site.cta")}</Link>
        </div>
      </section>
    </>
  );
}

export default LandingPage;
