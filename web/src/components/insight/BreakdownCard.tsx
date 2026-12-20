import { Card } from "@/components/ui/card";

export type BreakdownRow = { key?: string; label: string; count: number };

function percentText(count: number, total: number): string {
  if (total <= 0) return "0.0";
  return ((count / total) * 100).toFixed(1);
}

export function BreakdownBars({ rows }: { rows: BreakdownRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <ul className="space-y-3">
      {rows.map((row) => {
        const pct = total > 0 ? (row.count / total) * 100 : 0;
        return (
          <li key={row.key ?? row.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-foreground">{row.label}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{percentText(row.count, total)}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-chart-1" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function BreakdownCard({ title, rows, empty }: { title: string; rows: BreakdownRow[]; empty: string }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <Card className="p-5">
      <h2 className="text-sm font-medium text-foreground">{title}</h2>
      {rows.length === 0 || total <= 0 ? (
        <p data-state="empty" className="py-10 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <div className="mt-4">
          <BreakdownBars rows={rows} />
        </div>
      )}
    </Card>
  );
}
