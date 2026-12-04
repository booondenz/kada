import { ApiError, type AbuseReport, type LinkBlockRecord } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import { formatRetryAfter } from "@/lib/retryAfter";

/** The largest `limit` the reports route accepts. Anything larger is treated as the default 50. */
export const REPORT_LIMIT = 200;

/** The blocks route returns at most this many rows, newest first. */
export const HISTORY_LIMIT = 50;

export const EVIDENCE_KEY = "举报 #{id}";

export const REPORT_REASONS = ["porn", "gambling", "drugs", "fraud", "phishing", "malware", "other"] as const;

export type ReasonFilter = "all" | (typeof REPORT_REASONS)[number];
export type StatusFilter = "all" | "blocked" | "open" | "missing";
export type ReportAvailability = "blocked" | "open" | "missing";

const REASON_LABEL: Record<string, string> = {
  porn: "色情内容",
  gambling: "赌博",
  drugs: "毒品",
  fraud: "诈骗",
  phishing: "钓鱼网站",
  malware: "恶意软件",
  other: "其他",
};

const BLOCK_REASON: Record<string, string> = {
  porn: "因访客举报（色情内容）而停用",
  gambling: "因访客举报（赌博）而停用",
  drugs: "因访客举报（毒品）而停用",
  fraud: "因访客举报（诈骗）而停用",
  phishing: "因访客举报（钓鱼网站）而停用",
  malware: "因访客举报（恶意软件）而停用",
  other: "因访客举报（其他）而停用",
};

/**
 * A rejected operator secret is an HTTP 403.
 *
 * The body is a fixed English sentence today. Matching that sentence would treat any other failure that
 * happens to contain the same words as a bad secret, and would miss a 403 whose body changed.
 */
export function isOperatorDenied(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

function isSessionFailure(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export type WorkspacePhase = "unlock" | "denied" | "session" | "loading" | "error" | "ready";

export function workspacePhase(input: {
  hasSecret: boolean;
  hasToken: boolean;
  reportsError: unknown;
  reportsReady: boolean;
  reportsLoading: boolean;
  historyError: unknown;
  forced: "denied" | "session" | null;
}): WorkspacePhase {
  if (!input.hasSecret) return "unlock";
  if (input.forced === "denied" || isOperatorDenied(input.reportsError) || isOperatorDenied(input.historyError)) {
    return "denied";
  }
  if (
    input.forced === "session" ||
    !input.hasToken ||
    isSessionFailure(input.reportsError) ||
    isSessionFailure(input.historyError)
  ) {
    return "session";
  }
  if (input.reportsError) return "error";
  if (input.reportsLoading || !input.reportsReady) return "loading";
  return "ready";
}

export type HistoryPhase = "idle" | "loading" | "error" | "empty" | "ready";

/**
 * An empty history is not proof the short link is missing.
 *
 * The blocks route returns an empty list both when the code was never stopped and when it does not exist.
 * Only a later block or unblock can say which, and that answer is a 404.
 */
export function historyPhase(input: {
  requested: boolean;
  error: unknown;
  ready: boolean;
  loading: boolean;
  count: number;
}): HistoryPhase {
  if (!input.requested) return "idle";
  if (input.error) return "error";
  if (input.loading || !input.ready) return "loading";
  if (input.count === 0) return "empty";
  return "ready";
}

export function reportStatus(report: AbuseReport): ReportAvailability {
  if (report.link_id === null) return "missing";
  if (report.link_blocked) return "blocked";
  return "open";
}

export function reasonLabelKey(reason: string): string {
  return REASON_LABEL[reason] ?? REASON_LABEL.other;
}

export function blockReasonKey(reason: string): string {
  return BLOCK_REASON[reason] ?? BLOCK_REASON.other;
}

export function selectionFromReport(report: AbuseReport): { code: string; prefill: boolean; reasonKey: string } {
  return {
    code: report.short_code,
    prefill: reportStatus(report) === "open",
    reasonKey: blockReasonKey(report.reason),
  };
}

export function primaryAction(status: ReportAvailability | null): "block" | "unblock" {
  return status === "blocked" ? "unblock" : "block";
}

export function filtersActive(filter: { reason: ReasonFilter; status: StatusFilter; text: string }): boolean {
  return filter.reason !== "all" || filter.status !== "all" || filter.text.trim() !== "";
}

export function filterReports(
  reports: AbuseReport[],
  filter: { reason: ReasonFilter; status: StatusFilter; text: string },
): AbuseReport[] {
  const needle = filter.text.trim().toLowerCase();
  return reports.filter((report) => {
    if (filter.reason !== "all" && report.reason !== filter.reason) return false;
    if (filter.status !== "all" && reportStatus(report) !== filter.status) return false;
    if (!needle) return true;
    const haystack = `${report.short_code}\n${report.detail}\n${report.contact ?? ""}`.toLowerCase();
    return haystack.includes(needle);
  });
}

export function newestFirst(records: LinkBlockRecord[]): LinkBlockRecord[] {
  return [...records].sort((a, b) => {
    if (a.created_at === b.created_at) return b.id - a.id;
    return a.created_at < b.created_at ? 1 : -1;
  });
}

export type OperatorClient = {
  block: (token: string, code: string, reason: string, evidence: string) => Promise<unknown>;
  unblock: (token: string, code: string, reason: string) => Promise<unknown>;
};

/**
 * Sends a decision only after the operator has confirmed it, and only with a real block reason.
 *
 * An empty reason is not rewritten into a placeholder. The server would reject that placeholder anyway,
 * and a stored reason of "not stated" would pretend a decision had been explained.
 */
export async function commitOperatorAction(
  client: OperatorClient,
  input: {
    confirmed: boolean;
    action: "block" | "unblock" | null;
    token: string;
    code: string;
    reason: string;
    evidence: string;
  },
): Promise<{ outcome: "skipped" } | { outcome: "needs-reason" } | { outcome: "sent" }> {
  if (!input.confirmed || !input.action) return { outcome: "skipped" };
  const code = input.code.trim();
  if (!code) return { outcome: "skipped" };
  if (input.action === "block") {
    const reason = input.reason.trim();
    if (!reason) return { outcome: "needs-reason" };
    await client.block(input.token, code, reason, input.evidence.trim());
    return { outcome: "sent" };
  }
  await client.unblock(input.token, code, input.reason.trim());
  return { outcome: "sent" };
}

export type WriteFailure =
  | { type: "denied" }
  | { type: "session" }
  | { type: "reason" }
  | { type: "rate"; retryAfter: string | null }
  | { type: "message"; key: string };

export function writeFailure(error: unknown, action: "block" | "unblock"): WriteFailure {
  if (!(error instanceof ApiError)) return { type: "message", key: "操作失败，请稍后重试。" };
  switch (error.status) {
    case 400:
      return action === "block" ? { type: "reason" } : { type: "message", key: "操作失败，请稍后重试。" };
    case 401:
      return { type: "session" };
    case 403:
      return { type: "denied" };
    case 404:
      return { type: "message", key: "找不到这条短链。它可能已被所有者删除。" };
    case 409:
      return {
        type: "message",
        key: action === "block" ? "该链接已经停止访问。" : "该链接目前不是停止状态。",
      };
    case 429:
      return { type: "rate", retryAfter: error.retryAfter };
    default:
      return { type: "message", key: "操作失败，请稍后重试。" };
  }
}

export function rateLimitSentence(
  retryAfter: string | null,
  locale: Locale,
  now = Date.now(),
): { key: string; vars?: { time: string } } {
  if (retryAfter) {
    const time = formatRetryAfter(retryAfter, locale, now);
    if (time) return { key: "请求过于频繁，请在 {time} 后再试。", vars: { time } };
  }
  return { key: "请求过于频繁，请稍后重试。" };
}
