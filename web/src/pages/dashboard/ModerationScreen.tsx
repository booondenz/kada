import { StatusRegion } from "@/components/StatusRegion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/PageHeader";
import type { AbuseReport, LinkBlockRecord } from "@/lib/api";
import { useI18n, useT } from "@/lib/i18n";
import { formatWhen } from "@/lib/localeFormat";
import { cn } from "@/lib/utils";
import {
  HISTORY_LIMIT,
  REPORT_REASONS,
  reasonLabelKey,
  reportStatus,
  type ReasonFilter,
  type StatusFilter,
} from "./moderation";

export type ModerationScreenProps = {
  phase: "unlock" | "denied" | "session" | "loading" | "error" | "ready";
  secretInput: string;
  onSecretInput: (value: string) => void;
  onUnlock: () => void;
  onExit: () => void;
  onRetry: () => void;
  listMessage: string;
  reports: AbuseReport[];
  filtering: boolean;
  reasonFilter: ReasonFilter;
  statusFilter: StatusFilter;
  textFilter: string;
  onReasonFilter: (value: ReasonFilter) => void;
  onStatusFilter: (value: StatusFilter) => void;
  onTextFilter: (value: string) => void;
  selectedId: number | null;
  onSelect: (report: AbuseReport) => void;
  code: string;
  onCode: (value: string) => void;
  reason: string;
  onReason: (value: string) => void;
  evidence: string;
  onEvidence: (value: string) => void;
  primary: "block" | "unblock";
  onAskBlock: () => void;
  onAskUnblock: () => void;
  onAskHistory: () => void;
  confirm: "block" | "unblock" | null;
  onConfirm: () => void;
  onCancelConfirm: () => void;
  reasonError: string | null;
  actionError: string | null;
  busy: boolean;
  history: "idle" | "loading" | "empty" | "error" | "ready";
  historyMessage: string;
  onHistoryRetry: () => void;
  records: LinkBlockRecord[];
};

const SHELL = "mx-auto max-w-3xl space-y-6";

export function ModerationScreen(props: ModerationScreenProps) {
  const t = useT();
  const { locale } = useI18n();

  if (props.phase === "unlock" || props.phase === "denied") {
    const wrong = props.phase === "denied";
    return (
      <div data-screen="unlock" className={SHELL}>
        <Card className="mx-auto max-w-md p-6">
          <PageHeader
            title={t("运营")}
            description={t("这是部署时配置的 ADMIN_SECRET，只保存在这个浏览器里，清除站点数据后需要重新输入。")}
          />
          <form
            onSubmit={(event) => {
              event.preventDefault();
              props.onUnlock();
            }}
            className="mt-6 space-y-4"
          >
            <Field id="moderation-secret" label={t("运营密钥")} error={wrong ? t("密钥不对。") : undefined}>
              <Input
                id="moderation-secret"
                type="password"
                value={props.secretInput}
                onChange={(event) => props.onSecretInput(event.target.value)}
                aria-invalid={wrong}
                autoComplete="off"
              />
            </Field>
            <Button type="submit" disabled={!props.secretInput.trim()}>
              {t("进入")}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const exit = (
    <Button variant="secondary" onClick={props.onExit}>
      {t("退出运营")}
    </Button>
  );

  if (props.phase === "session") {
    return (
      <div data-screen="session" className={SHELL}>
        <PageHeader
          title={t("运营")}
          description={t("访客举报，以及停用和恢复；每次决定会记下原因与证据。")}
          actions={exit}
        />
        <StatusRegion state="error" message={t("会话无效或已过期，请刷新后重试。")} onRetry={props.onRetry} />
      </div>
    );
  }

  const windowLabel = props.filtering
    ? t("最近 200 条中的 {n} 条", { n: props.reports.length })
    : t("以下为最近 200 条举报");

  return (
    <div data-screen={props.phase === "ready" ? "workbench" : props.phase} className={SHELL}>
      <PageHeader
        title={t("运营")}
        description={t("访客举报，以及停用和恢复；每次决定会记下原因与证据。")}
        actions={exit}
      />

      {props.phase === "loading" ? <StatusRegion state="loading" /> : null}
      {props.phase === "error" ? (
        <StatusRegion state="error" message={props.listMessage} onRetry={props.onRetry} />
      ) : null}
      {props.phase === "ready" ? (
      <Card className="overflow-hidden p-0">
        <div className="space-y-3 px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{windowLabel}</p>
            <Button variant="ghost" size="sm" onClick={props.onRetry}>
              {t("重新加载")}
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field id="moderation-reason-filter" label={t("按原因筛选")}>
              <NativeSelect
                id="moderation-reason-filter"
                value={props.reasonFilter}
                onChange={(event) => props.onReasonFilter(event.target.value as ReasonFilter)}
              >
                <option value="all">{t("全部原因")}</option>
                {REPORT_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {t(reasonLabelKey(reason))}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="moderation-status-filter" label={t("按状态筛选")}>
              <NativeSelect
                id="moderation-status-filter"
                value={props.statusFilter}
                onChange={(event) => props.onStatusFilter(event.target.value as StatusFilter)}
              >
                <option value="all">{t("全部状态")}</option>
                <option value="blocked">{t("该链接当前已停用")}</option>
                <option value="open">{t("该链接当前未停用")}</option>
                <option value="missing">{t("短链已不存在")}</option>
              </NativeSelect>
            </Field>
            <Field id="moderation-text-filter" label={t("搜索短码、详情或联系方式")}>
              <Input
                id="moderation-text-filter"
                value={props.textFilter}
                onChange={(event) => props.onTextFilter(event.target.value)}
              />
            </Field>
          </div>
        </div>

        {props.reports.length === 0 ? (
          <StatusRegion
            state="empty"
            empty={props.filtering ? t("没有匹配的举报") : t("还没有人举报。")}
          />
        ) : (
          <ul className="divide-y divide-border">
            {props.reports.map((report) => {
              const status = reportStatus(report);
              const selected = report.id === props.selectedId;
              return (
                <li
                  key={report.id}
                  data-code={report.short_code}
                  data-selected={selected ? "true" : "false"}
                  className={cn(
                    "px-5 py-4",
                    selected && "bg-sidebar-accent text-sidebar-accent-foreground",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <button
                      type="button"
                      onClick={() => props.onSelect(report)}
                      className="rounded-md bg-muted px-2 py-0.5 font-mono text-sm text-foreground hover:underline focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
                    >
                      {report.short_code}
                    </button>
                    <Badge variant="secondary">{t(reasonLabelKey(report.reason))}</Badge>
                    <span className="text-xs text-muted-foreground">{formatWhen(report.created_at, locale)}</span>
                    {status === "blocked" ? (
                      <span className="text-xs font-medium text-destructive">{t("该链接已被停止访问")}</span>
                    ) : status === "missing" ? (
                      <span className="text-xs text-muted-foreground">{t("该短链已不存在")}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => props.onSelect(report)}
                        className="text-xs text-foreground underline-offset-4 hover:underline"
                      >
                        {t("据此停用")}
                      </button>
                    )}
                  </div>
                  {report.detail ? <p className="mt-1 text-sm text-foreground">{report.detail}</p> : null}
                  {report.contact ? <p className="mt-1 text-xs text-muted-foreground">{report.contact}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      ) : null}

      <Card className="space-y-3 p-5">
        <Field id="moderation-code" label={t("短链代码")}>
          <Input
            id="moderation-code"
            value={props.code}
            onChange={(event) => props.onCode(event.target.value)}
            className="font-mono"
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="moderation-reason" label={t("停用原因")} error={props.reasonError ?? undefined}>
            <Input
              id="moderation-reason"
              value={props.reason}
              onChange={(event) => props.onReason(event.target.value)}
              aria-invalid={Boolean(props.reasonError)}
            />
          </Field>
          <Field id="moderation-evidence" label={t("证据（举报编号或链接）")}>
            <Input
              id="moderation-evidence"
              value={props.evidence}
              onChange={(event) => props.onEvidence(event.target.value)}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            data-action="block"
            variant={props.primary === "block" ? "primary" : "secondary"}
            onClick={props.onAskBlock}
            disabled={props.busy || !props.code.trim()}
          >
            {t("停止访问")}
          </Button>
          <Button
            data-action="unblock"
            variant={props.primary === "unblock" ? "primary" : "secondary"}
            onClick={props.onAskUnblock}
            disabled={props.busy || !props.code.trim()}
          >
            {t("恢复访问")}
          </Button>
          <Button variant="ghost" onClick={props.onAskHistory} disabled={!props.code.trim()}>
            {t("查看处理记录")}
          </Button>
        </div>

        {props.confirm ? (
          <div data-confirm={props.confirm} className="space-y-3 border-t border-border pt-3">
            <p className="text-sm text-foreground">
              {props.confirm === "block"
                ? t("即将停止短链 {code} 的访问。", { code: props.code.trim() })
                : t("即将恢复短链 {code} 的跳转。", { code: props.code.trim() })}
            </p>
            <p className="text-sm text-foreground">
              {props.confirm === "block"
                ? t("确认后，访客再打开这条短链会看到链接已停止访问，而不会看到「未找到」。")
                : t("确认后，这条短链将恢复跳转。")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={props.onConfirm} disabled={props.busy}>
                {props.confirm === "block" ? t("确认停止访问") : t("确认恢复访问")}
              </Button>
              <Button variant="secondary" onClick={props.onCancelConfirm} disabled={props.busy}>
                {t("取消")}
              </Button>
            </div>
          </div>
        ) : null}

        {props.actionError ? <p className="text-sm text-destructive">{props.actionError}</p> : null}

        {props.history !== "idle" ? <h2 className="text-sm font-semibold text-foreground">{t("处理记录")}</h2> : null}
        {props.history === "loading" ? (
          <div data-history="loading">
            <StatusRegion state="loading" />
          </div>
        ) : null}
        {props.history === "error" ? (
          <div data-history="error">
            <StatusRegion state="error" message={props.historyMessage} onRetry={props.onHistoryRetry} />
          </div>
        ) : null}
        {props.history === "empty" ? (
          <p data-history="empty" className="text-sm text-muted-foreground">
            {t("这条短链还没有处理记录。")}
          </p>
        ) : null}
        {props.history === "ready" ? (
          <div data-history="ready" className="space-y-2">
            {props.records.length === HISTORY_LIMIT ? (
              <p className="text-sm text-muted-foreground">{t("仅显示最近 50 条记录")}</p>
            ) : null}
            <ul className="space-y-2 border-t border-border pt-3 text-sm text-foreground">
              {props.records.map((row) => (
                <li key={row.id} className="flex flex-wrap gap-x-2">
                  <span className="text-muted-foreground">{formatWhen(row.created_at, locale)}</span>
                  <span>{row.reason}</span>
                  {row.evidence ? <span className="text-muted-foreground">{row.evidence}</span> : null}
                  <span>{t("运营")}</span>
                  {row.lifted_at ? (
                    <span>{t("已于 {time} 恢复访问。", { time: formatWhen(row.lifted_at, locale) })}</span>
                  ) : null}
                  {row.lift_reason ? (
                    <span>
                      {t("恢复原因")} {row.lift_reason}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
