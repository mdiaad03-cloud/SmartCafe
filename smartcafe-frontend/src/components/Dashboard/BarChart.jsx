import { useState } from "react";
import { useI18n } from "../../i18n";
import { formatMoney } from "./format";

const HEIGHT = 180;
const TOP = 22;
const BASE = HEIGHT - 22;

// One colour bars drawn in percentages, so text keeps its size on any width.
// data: [{label, name, value}]; `name` is the full label for the tooltip and table.
export default function BarChart({ title, data, head, unit = "" }) {
  const { t, dir } = useI18n();
  const [picked, setPicked] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = 100 / Math.max(1, data.length);
  const few = data.length <= 10;
  const every = Math.ceil(data.length / 12);
  const value = (d) => `${formatMoney(d.value)}${unit ? ` ${unit}` : ""}`;

  return (
    <div>
      <h2 className="font-display text-base font-extrabold text-ink">{title}</h2>
      <p aria-hidden="true" className="text-xs text-muted min-h-4">
        {picked ? `${picked.name}: ${value(picked)}` : t("own.rep.tapBar")}
      </p>
      <div className="overflow-x-auto">
        <svg aria-hidden="true" width="100%" height={HEIGHT} style={{ minWidth: data.length * 16 }} direction="ltr">
          <line x1="0" x2="100%" y1={BASE} y2={BASE} stroke="var(--color-line)" strokeWidth="1" />
          {data.map((d, index) => {
            // Time runs with the reading direction.
            const position = dir === "rtl" ? data.length - 1 - index : index;
            const height = d.value ? Math.max(3, (d.value / max) * (BASE - TOP)) : 0;
            const middle = `${(position + 0.5) * slot}%`;
            return (
              <g key={d.name} onClick={() => setPicked(d)} onMouseEnter={() => setPicked(d)} className="cursor-pointer">
                <title>{`${d.name}: ${value(d)}`}</title>
                <rect x={`${position * slot}%`} y="0" width={`${slot}%`} height={HEIGHT} fill="transparent" />
                <rect x={`${(position + 0.18) * slot}%`} y={BASE - height} width={`${slot * 0.64}%`} height={height} rx="3" fill="var(--color-coral)" />
                {(few || picked?.name === d.name) && d.value > 0 && (
                  <text x={middle} y={BASE - height - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--color-ink)">
                    {formatMoney(d.value)}
                  </text>
                )}
                {index % every === 0 && (
                  <text x={middle} y={HEIGHT - 6} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.name}>
              <th scope="row">{d.name}</th>
              <td>{value(d)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
