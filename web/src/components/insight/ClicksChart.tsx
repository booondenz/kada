import { useId, useState } from "react";
import { useT } from "@/lib/i18n";
import { fillDays, type DayCount } from "./series";

type Range = 7 | 30;

/**
 * Daily clicks as an area line.
 *
 * The only windows on offer are the ones the daily endpoint can fill: it
 * returns the last 30 days, and 7 is a slice of that. A longer range would be
 * a chart of days the API never sent.
 */
export function ClicksChart({ daily, quiet }: { daily: DayCount[]; quiet?: string }) {
  const t = useT();
  const [range, setRange] = useState<Range>(7);
  const gradientId = useId().replace(/:/g, "");
  const series = fillDays(daily, range);
  const sum = series.reduce((total, day) => total + day.count, 0);
  const peak = Math.max(...series.map((day) => day.count), 0);
  // A flat zero series still needs a scale so the line has somewhere to sit.
  // The axis itself only labels zero: a tick at 1 would invent a click.
  const max = peak > 0 ? peak : 1;
  const mid = Math.round(peak / 2);

  const width = 640;
  const height = 220;
  const padL = 36;
  const padR = 12;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const coords = series.map((day, index) => {
    const x = padL + (series.length === 1 ? plotW / 2 : (index / (series.length - 1)) * plotW);
    const y = padT + (1 - day.count / max) * plotH;
    return { x, y, day };
  });
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const area = `${line} L${coords[coords.length - 1]?.x.toFixed(1) ?? padL} ${padT + plotH} L${coords[0]?.x.toFixed(1) ?? padL} ${padT + plotH} Z`;
  const yTicks = peak === 0 ? [0] : mid > 0 && mid < peak ? [peak, mid, 0] : [peak, 0];
  const labelEvery = range === 7 ? 1 : 5;

  return (
    <section className="rounded-xl border border-line bg-canvas p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-body">{t("点击数")}</h2>
        <div className="flex items-center gap-3">
          <p className="text-sm tabular-nums text-muted">{t("{n} 次点击", { n: sum.toLocaleString() })}</p>
          <select
            aria-label={t("点击数")}
            value={range}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (next === 7 || next === 30) setRange(next);
            }}
            className="rounded-md border border-line bg-canvas px-2 py-1 text-sm text-body"
          >
            <option value={7}>{t("过去 7 天")}</option>
            <option value={30}>{t("过去 30 天")}</option>
          </select>
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t("点击数")} className="mt-2 w-full">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {yTicks.map((tick) => {
          const y = padT + (1 - tick / max) * plotH;
          return (
            <g key={tick}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} className="stroke-line" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-faint" fontSize="11">
                {tick.toLocaleString()}
              </text>
            </g>
          );
        })}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((point, index) =>
          index % labelEvery === 0 || index === coords.length - 1 ? (
            <text
              key={point.day.date}
              x={point.x}
              y={height - 8}
              textAnchor={index === coords.length - 1 ? "end" : "middle"}
              className="fill-faint"
              fontSize="11"
            >
              {`${point.day.date.slice(5, 7)}/${point.day.date.slice(8, 10)}`}
            </text>
          ) : null,
        )}
      </svg>
      {quiet && sum === 0 ? <p className="pb-1 text-center text-sm text-muted">{quiet}</p> : null}
    </section>
  );
}
