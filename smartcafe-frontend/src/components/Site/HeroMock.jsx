import { useI18n } from "../../i18n";

const PEOPLE = [
  { name: "p1", color: "bg-peach", items: [["i1", 75], ["i4", 45]] },
  { name: "p2", color: "bg-sky", items: [["i2", 35]] },
  { name: "p3", color: "bg-lavender", items: [["i3", 60]] },
];

const sum = (items) => items.reduce((total, [, price]) => total + price, 0);

// A drawing of the product: the shared cart on a guest's phone and the ticket at the bar.
export default function HeroMock() {
  const { t } = useI18n();
  const egp = t("own.egp");

  return (
    <div role="img" aria-label={t("own.land.mockLabel")} className="relative mx-auto w-full max-w-[420px] pb-2">
      <div aria-hidden="true">
        <div className="w-[82%] max-w-[300px] rounded-[42px] bg-ink p-2.5 shadow-[0_30px_50px_-25px_rgba(30,26,23,0.55)]">
          <div className="rounded-[34px] bg-cream px-3 pt-3 pb-4">
            <div className="mx-auto mb-3 h-1.5 w-20 rounded-full bg-ink/80" />
            <p className="font-display text-base font-extrabold text-ink">{t("own.land.mockCart")}</p>
            <p className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className="w-2 h-2 rounded-full bg-live" />
              {t("own.land.mockLive")}
            </p>
            <div className="mt-3 space-y-2">
              {PEOPLE.map((person) => (
                <div key={person.name} className="rounded-2xl bg-white border border-line p-2.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-7 h-7 rounded-full ${person.color} flex items-center justify-center text-xs font-extrabold text-ink`}>
                      {t(`own.land.${person.name}`).charAt(0)}
                    </span>
                    <span className="flex-1 text-sm font-bold text-ink">{t(`own.land.${person.name}`)}</span>
                    <span className="text-sm font-extrabold text-ink">{sum(person.items)} {egp}</span>
                  </div>
                  {person.items.map(([item, price]) => (
                    <p key={item} className="flex justify-between gap-2 ps-9 text-[11px] text-muted">
                      <span>{t(`own.land.${item}`)}</span>
                      <span>{price}</span>
                    </p>
                  ))}
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between border-t-2 border-dashed border-line pt-2 text-sm font-bold text-ink">
              <span>{t("own.land.mockTotal")}</span>
              <span>{PEOPLE.reduce((total, p) => total + sum(p.items), 0)} {egp}</span>
            </div>
            <p className="mt-2 rounded-full bg-coral py-2.5 text-center text-xs font-bold text-white">{t("own.land.mockSend")}</p>
          </div>
        </div>

        <div className="land-ticket relative -mt-5 ms-auto w-[62%] max-w-[240px] rotate-3 bg-white px-4 pt-3 pb-4 shadow-[0_18px_30px_-14px_rgba(30,26,23,0.45)] border border-line">
          <div className="absolute -top-3 inset-x-0 mx-auto h-6 w-20 -rotate-2 bg-brand/80" />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted">{t("own.land.mockTicket")}</span>
            <span className="rounded-full bg-coral px-2 py-0.5 text-[10px] font-bold text-white">{t("own.land.mockNew")}</span>
          </div>
          <p className="font-display text-xl font-extrabold text-ink">#27 · {t("own.orders.table", { n: 4 })}</p>
          <div className="mt-2 border-t border-dashed border-ink/30">
            {[["i1", "n1"], ["i2", "n2"]].map(([item, note]) => (
              <div key={item} className="border-b border-dashed border-ink/30 py-1.5">
                <p className="text-sm font-bold text-ink">1 × {t(`own.land.${item}`)}</p>
                <p className="mt-0.5 inline-block rounded bg-brand/40 px-1.5 text-xs font-semibold text-ink">{t(`own.land.${note}`)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
