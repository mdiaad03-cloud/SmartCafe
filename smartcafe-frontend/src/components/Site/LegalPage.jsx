import { useI18n } from "../../i18n";
import { supportLink } from "../Dashboard/format";

// `name` is "privacy" or "terms"; each has five headed paragraphs.
export default function LegalPage({ name }) {
  const { t } = useI18n();
  const support = supportLink();

  return (
    <>
      <article className="container max-md:!px-4 py-10">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-extrabold text-ink">{t(`own.${name}.title`)}</h1>
          <p className="mt-1 text-sm text-muted">{t("own.legal.updated")}</p>
          <p className="mt-5 text-base text-ink">{t(`own.${name}.intro`)}</p>
          {[1, 2, 3, 4, 5].map((n) => (
            <section key={n} className="mt-7">
              <h2 className="font-display text-xl font-extrabold text-ink">{t(`own.${name}.h${n}`)}</h2>
              <p className="mt-2 text-base leading-8 text-ink/85">{t(`own.${name}.p${n}`)}</p>
            </section>
          ))}
          {support && (
            <p className="mt-8 text-sm text-ink">
              {t("own.legal.contact")}{" "}
              <a href={support} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-[44px] font-semibold underline">
                {t("own.site.whatsapp")}
              </a>
            </p>
          )}
        </div>
      </article>
    </>
  );
}
