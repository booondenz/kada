import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ApiError, type AbuseReport, type LinkBlockRecord } from "@/lib/api";
import { clearAdminSecret, getAdminSecret, setAdminSecret, subscribeAdminSecret } from "@/lib/adminSecret";
import { I18nProvider } from "@/lib/i18n";
import { en, zh } from "@/lib/i18n/dictionary";
import { formatWhen } from "@/lib/localeFormat";
import { formatRetryAfter } from "@/lib/retryAfter";
import ModerationPage, { ModerationScreen, type ModerationScreenProps } from "./Moderation";
import {
  EVIDENCE_KEY,
  REPORT_LIMIT,
  blockReasonKey,
  commitOperatorAction,
  filterReports,
  historyPhase,
  isOperatorDenied,
  primaryAction,
  rateLimitSentence,
  reportStatus,
  selectionFromReport,
  workspacePhase,
  writeFailure,
} from "./moderation";

function page(node: ReactNode) {
  return renderToStaticMarkup(
    <I18nProvider>
      <MemoryRouter initialEntries={["/dashboard/moderation"]}>{node}</MemoryRouter>
    </I18nProvider>,
  );
}

const openReport: AbuseReport = {
  id: 12,
  short_code: "AbC",
  link_id: 3,
  reason: "fraud",
  detail: "Asks for a bank code",
  contact: "Ada@Example.com",
  created_at: "2026-12-01T08:00:00Z",
  link_blocked: false,
};

const blockedReport: AbuseReport = {
  ...openReport,
  id: 14,
  short_code: "stop",
  link_id: 9,
  link_blocked: true,
  detail: "already stopped",
  contact: null,
};

const missingReport: AbuseReport = {
  ...openReport,
  id: 13,
  short_code: "gone",
  link_id: null,
  link_blocked: true,
  detail: "",
  contact: null,
};

const record: LinkBlockRecord = {
  id: 4,
  short_code: "AbC",
  reason: "fraud report",
  evidence: "report 12",
  operator: "operator",
  created_at: "2026-12-01T08:00:00Z",
  lifted_at: "2026-12-02T09:00:00Z",
  lift_reason: "appeal accepted",
  lifted_by: "operator",
};

function screen(overrides: Partial<ModerationScreenProps> = {}) {
  const props: ModerationScreenProps = {
    phase: "ready",
    secretInput: "",
    onSecretInput: () => {},
    onUnlock: () => {},
    onExit: () => {},
    onRetry: () => {},
    listMessage: "操作失败，请稍后重试。",
    reports: [openReport, blockedReport, missingReport],
    filtering: false,
    reasonFilter: "all",
    statusFilter: "all",
    textFilter: "",
    onReasonFilter: () => {},
    onStatusFilter: () => {},
    onTextFilter: () => {},
    selectedId: null,
    onSelect: () => {},
    code: "",
    onCode: () => {},
    reason: "",
    onReason: () => {},
    evidence: "",
    onEvidence: () => {},
    primary: "block",
    onAskBlock: () => {},
    onAskUnblock: () => {},
    onAskHistory: () => {},
    confirm: null,
    onConfirm: () => {},
    onCancelConfirm: () => {},
    reasonError: null,
    actionError: null,
    busy: false,
    history: "idle",
    historyMessage: "操作失败，请稍后重试。",
    onHistoryRetry: () => {},
    records: [],
    ...overrides,
  };
  return page(<ModerationScreen {...props} />);
}

const idleWorkspace = {
  hasSecret: true,
  hasToken: true,
  reportsError: undefined as unknown,
  reportsReady: true,
  reportsLoading: false,
  historyError: undefined as unknown,
  forced: null as null,
};

describe("operator denial", () => {
  it("treats HTTP 403 as a rejected secret, whatever the English body says", () => {
    expect(isOperatorDenied(new ApiError("something else", 403, null))).toBe(true);
    expect(isOperatorDenied(new ApiError("this account is not an operator", 403, null))).toBe(true);
    expect(isOperatorDenied(new Error("this account is not an operator"))).toBe(false);
    expect(isOperatorDenied(new ApiError("this account is not an operator", 500, null))).toBe(false);
    expect(isOperatorDenied(new ApiError("this account is not an operator", 401, null))).toBe(false);
  });

  it("opens the unlock gate on 403 instead of an empty report list", () => {
    expect(
      workspacePhase({
        ...idleWorkspace,
        reportsReady: false,
        reportsError: new ApiError("this account is not an operator", 403, null),
      }),
    ).toBe("denied");
    expect(workspacePhase({ ...idleWorkspace, historyError: new ApiError("nope", 403, null) })).toBe("denied");
    expect(workspacePhase({ ...idleWorkspace, historyError: new ApiError("no token", 401, null) })).toBe("session");

    const html = screen({ phase: "denied", reports: [] });
    expect(html).toContain("密钥不对。");
    expect(html).toContain("运营密钥");
    expect(html).toContain('data-screen="unlock"');
    expect(html).not.toContain("还没有人举报。");
    expect(html).not.toContain("this account is not an operator");
  });

  it("does not treat an English operator sentence on another status as a bad secret", () => {
    expect(
      workspacePhase({
        ...idleWorkspace,
        reportsReady: false,
        reportsError: new Error("this account is not an operator"),
      }),
    ).toBe("error");
  });
});

describe("report list states", () => {
  it("keeps a failed list from looking like nobody reported anything", () => {
    expect(
      workspacePhase({
        ...idleWorkspace,
        reportsReady: false,
        reportsError: new ApiError("cannot reach the API at /api/admin/reports", 500, null),
      }),
    ).toBe("error");

    const html = screen({ phase: "error", reports: [] });
    expect(html).toContain('data-state="error"');
    expect(html).toContain("操作失败，请稍后重试。");
    expect(html).toContain("重新加载");
    expect(html).not.toContain("还没有人举报。");
    expect(html).not.toContain("cannot reach the API");
  });

  it("keeps loading, a real empty window, and a filter that matched nothing apart", () => {
    expect(
      workspacePhase({
        ...idleWorkspace,
        reportsReady: false,
        reportsLoading: true,
      }),
    ).toBe("loading");
    expect(
      workspacePhase({
        ...idleWorkspace,
        reportsReady: false,
        reportsLoading: false,
      }),
    ).toBe("loading");

    const loading = screen({ phase: "loading", reports: [] });
    expect(loading).toContain('data-state="loading"');
    expect(loading).toContain("加载中...");
    expect(loading).not.toContain("还没有人举报。");
    expect(loading).not.toContain("没有匹配的举报");

    const empty = screen({ phase: "ready", reports: [], filtering: false });
    expect(empty).toContain("还没有人举报。");
    expect(empty).toContain("以下为最近 200 条举报");
    expect(empty).not.toContain("没有匹配的举报");

    const unmatched = screen({ phase: "ready", reports: [], filtering: true });
    expect(unmatched).toContain("没有匹配的举报");
    expect(unmatched).toContain("最近 200 条中的 0 条");
    expect(unmatched).not.toContain("还没有人举报。");
  });

  it("filters only the reports already loaded", () => {
    const reports = [openReport, blockedReport, missingReport];

    expect(filterReports(reports, { reason: "fraud", status: "all", text: "" })).toHaveLength(3);
    expect(filterReports(reports, { reason: "porn", status: "all", text: "" })).toHaveLength(0);
    expect(filterReports(reports, { reason: "all", status: "blocked", text: "" }).map((row) => row.id)).toEqual([14]);
    expect(filterReports(reports, { reason: "all", status: "open", text: "" }).map((row) => row.id)).toEqual([12]);
    expect(filterReports(reports, { reason: "all", status: "missing", text: "" }).map((row) => row.id)).toEqual([13]);
    expect(filterReports(reports, { reason: "all", status: "all", text: "bank" }).map((row) => row.id)).toEqual([12]);
    expect(filterReports(reports, { reason: "all", status: "all", text: "ADA@" }).map((row) => row.id)).toEqual([12]);
    expect(filterReports(reports, { reason: "all", status: "all", text: "abc" }).map((row) => row.id)).toEqual([12]);

    const html = screen({ phase: "ready", filtering: true, reports: [openReport] });
    expect(html).toContain("最近 200 条中的 1 条");
    expect(html).toContain("按原因筛选");
    expect(html).toContain("按状态筛选");
  });

  it("does not offer a block action when the short link is already gone", () => {
    expect(reportStatus(missingReport)).toBe("missing");
    expect(reportStatus({ ...missingReport, link_blocked: false })).toBe("missing");
    expect(reportStatus(blockedReport)).toBe("blocked");
    expect(reportStatus(openReport)).toBe("open");

    const html = screen();
    const row = (code: string) => {
      const marker = `data-code="${code}"`;
      const at = html.indexOf(marker);
      return html.slice(at, html.indexOf("</li>", at));
    };

    expect(row("gone")).toContain("该短链已不存在");
    expect(row("gone")).not.toContain("据此停用");
    expect(row("stop")).toContain("该链接已被停止访问");
    expect(row("stop")).not.toContain("据此停用");
    expect(row("AbC")).toContain("据此停用");
    expect(row("AbC")).not.toContain("该短链已不存在");
    expect(html).not.toContain("bg-red-50");
    expect(html).not.toContain("text-red-700");
    expect(html).not.toContain("emerald-600");
  });

  it("selects an open report with one complete sentence, not a glued fragment", () => {
    const selected = selectionFromReport(openReport);
    expect(selected.code).toBe("AbC");
    expect(selected.prefill).toBe(true);
    expect(selected.reasonKey).toBe("因访客举报（诈骗）而停用");
    expect(blockReasonKey("fraud")).toBe("因访客举报（诈骗）而停用");
    expect(EVIDENCE_KEY).toBe("举报 #{id}");
    expect(selectionFromReport(missingReport).prefill).toBe(false);
    expect(selectionFromReport(blockedReport).prefill).toBe(false);

    const html = screen({ selectedId: 12, code: "AbC", reason: "因访客举报（诈骗）而停用", evidence: "举报 #12" });
    expect(html).toContain("bg-sidebar-accent");
    expect(html).toContain('data-selected="true"');
    expect(html).toContain("因访客举报（诈骗）而停用");
    expect(html).toContain("举报 #12");
    expect(html).not.toContain("访客举报：");
  });
});

describe("confirmation", () => {
  const client = () => ({ block: vi.fn(), unblock: vi.fn() });
  const input = {
    confirmed: false,
    action: "block" as const,
    token: "guest",
    code: "AbC",
    reason: "fraud",
    evidence: "举报 #12",
  };

  it("does not call block or unblock until the operator confirms", async () => {
    const api = client();
    await expect(commitOperatorAction(api, input)).resolves.toEqual({ outcome: "skipped" });
    await expect(commitOperatorAction(api, { ...input, action: "unblock" })).resolves.toEqual({ outcome: "skipped" });
    await expect(commitOperatorAction(api, { ...input, action: null, confirmed: true })).resolves.toEqual({
      outcome: "skipped",
    });
    expect(api.block).not.toHaveBeenCalled();
    expect(api.unblock).not.toHaveBeenCalled();

    const asking = screen({ code: "AbC", confirm: null });
    expect(asking).toContain("停止访问");
    expect(asking).toContain("恢复访问");
    expect(asking).not.toContain("确认停止访问");
    expect(asking).not.toContain("确认恢复访问");

    const confirming = screen({ code: "AbC", confirm: "block", reason: "fraud" });
    expect(confirming).toContain("确认停止访问");
    expect(confirming).toContain("即将停止短链 AbC 的访问。");
    expect(confirming).toContain("确认后，访客再打开这条短链会看到链接已停止访问，而不会看到「未找到」。");
    expect(confirming).not.toContain("确认恢复访问");
  });

  it("does not call block when the reason is empty, and never substitutes a placeholder", async () => {
    const api = client();
    await expect(commitOperatorAction(api, { ...input, confirmed: true, reason: "  " })).resolves.toEqual({
      outcome: "needs-reason",
    });
    expect(api.block).not.toHaveBeenCalled();

    await expect(commitOperatorAction(api, { ...input, confirmed: true, reason: "  because  " })).resolves.toEqual({
      outcome: "sent",
    });
    expect(api.block).toHaveBeenCalledTimes(1);
    expect(api.block).toHaveBeenCalledWith("guest", "AbC", "because", "举报 #12");
    expect(api.block.mock.calls[0]).not.toContain("未填写");
    expect(api.block.mock.calls[0]).not.toContain("not stated");

    const html = screen({ code: "AbC", confirm: "block", reason: "", reasonError: "请填写停用原因。" });
    expect(html).toContain("请填写停用原因。");
    expect(html).not.toContain("未填写");
  });

  it("sends an unblock only after confirm, with an optional reason", async () => {
    const api = client();
    await expect(
      commitOperatorAction(api, { ...input, action: "unblock", confirmed: true, reason: "" }),
    ).resolves.toEqual({ outcome: "sent" });
    expect(api.unblock).toHaveBeenCalledWith("guest", "AbC", "");
    expect(api.block).not.toHaveBeenCalled();

    const html = screen({ code: "stop", confirm: "unblock", primary: "unblock" });
    expect(html).toContain("确认恢复访问");
    expect(html).toContain("确认后，这条短链将恢复跳转。");
    expect(html).toContain("即将恢复短链 stop 的跳转。");
    expect(primaryAction("blocked")).toBe("unblock");
    expect(primaryAction("open")).toBe("block");
    expect(primaryAction(null)).toBe("block");

    const unblock = html.match(/<button[^>]*data-action="unblock"[^>]*>/)?.[0] ?? "";
    const block = html.match(/<button[^>]*data-action="block"[^>]*>/)?.[0] ?? "";
    expect(unblock).toContain("bg-primary");
    expect(block).not.toContain("bg-primary");
  });

  it("uses different sentences for a missing link and a conflict", () => {
    const missing = writeFailure(new ApiError("link not found", 404, null), "block");
    const already = writeFailure(new ApiError("link is already stopped", 409, null), "block");
    const notStopped = writeFailure(new ApiError("link is not stopped", 409, null), "unblock");
    const badReason = writeFailure(new ApiError("a reason is required: reason", 400, null), "block");

    expect(missing).toEqual({ type: "message", key: "找不到这条短链。它可能已被所有者删除。" });
    expect(already).toEqual({ type: "message", key: "该链接已经停止访问。" });
    expect(notStopped).toEqual({ type: "message", key: "该链接目前不是停止状态。" });
    expect(badReason).toEqual({ type: "reason" });
    expect(writeFailure(new ApiError("this account is not an operator", 403, null), "block")).toEqual({
      type: "denied",
    });
    expect(writeFailure(new ApiError("no token", 401, null), "unblock")).toEqual({ type: "session" });
    expect(writeFailure(new Error("cannot reach the API at /api/admin/links/abc/block"), "block")).toEqual({
      type: "message",
      key: "操作失败，请稍后重试。",
    });

    const notFound = screen({ actionError: "找不到这条短链。它可能已被所有者删除。" });
    const conflict = screen({ actionError: "该链接已经停止访问。" });
    expect(notFound).toContain("找不到这条短链。它可能已被所有者删除。");
    expect(notFound).not.toContain("link not found");
    expect(notFound).not.toContain("该链接已经停止访问。");
    expect(conflict).toContain("该链接已经停止访问。");
    expect(conflict).not.toContain("link is already stopped");
    expect(conflict).not.toContain("找不到这条短链。它可能已被所有者删除。");
  });

  it("says when a 429 allows another try, without inventing a new contract", () => {
    const now = Date.parse("2026-12-01T00:00:00Z");
    expect(rateLimitSentence(null, "zh", now)).toEqual({ key: "请求过于频繁，请稍后重试。" });
    expect(rateLimitSentence("120", "zh", now)).toEqual({
      key: "请求过于频繁，请在 {time} 后再试。",
      vars: { time: formatRetryAfter("120", "zh", now) },
    });
    expect(formatRetryAfter("120", "zh", now)).toBe(new Date(now + 120_000).toLocaleString("zh-CN"));
    expect(writeFailure(new ApiError("slow down", 429, "120"), "block")).toEqual({
      type: "rate",
      retryAfter: "120",
    });
  });
});

describe("decision history", () => {
  it("keeps an empty history distinct from a failed load and from a missing link", () => {
    expect(historyPhase({ requested: false, error: undefined, ready: false, loading: false, count: 0 })).toBe("idle");
    expect(historyPhase({ requested: true, error: undefined, ready: false, loading: true, count: 0 })).toBe("loading");
    expect(historyPhase({ requested: true, error: undefined, ready: true, loading: false, count: 0 })).toBe("empty");
    expect(
      historyPhase({
        requested: true,
        error: new ApiError("nope", 500, null),
        ready: false,
        loading: false,
        count: 0,
      }),
    ).toBe("error");

    const region = (html: string) => {
      const at = html.indexOf("data-history=");
      return html.slice(at, html.indexOf("</section>", at));
    };

    const empty = screen({ history: "empty", records: [], code: "AbC", reports: [openReport] });
    const emptyHistory = region(empty);
    expect(emptyHistory).toContain("这条短链还没有处理记录。");
    expect(emptyHistory).not.toContain("找不到这条短链");
    expect(emptyHistory).not.toContain("该短链已不存在");
    expect(emptyHistory).not.toContain("重新加载");

    const failed = screen({ history: "error", records: [], code: "AbC", reports: [openReport] });
    const failedHistory = region(failed);
    expect(failedHistory).toContain('data-history="error"');
    expect(failedHistory).toContain("操作失败，请稍后重试。");
    expect(failedHistory).toContain("重新加载");
    expect(failedHistory).not.toContain("这条短链还没有处理记录。");
    expect(failedHistory).not.toContain("该短链已不存在");

    const loading = screen({ history: "loading", code: "AbC", reports: [openReport] });
    expect(loading).toContain('data-state="loading"');
    expect(loading).not.toContain("这条短链还没有处理记录。");
  });

  it("shows the shared operator label and formatted times, not the raw operator string", () => {
    const html = screen({ history: "ready", records: [record], code: "AbC" });
    expect(html).toContain("运营");
    expect(html).toContain("fraud report");
    expect(html).toContain("report 12");
    expect(html).toContain("appeal accepted");
    expect(html).toContain(formatWhen(record.created_at, "zh"));
    expect(html).toContain(formatWhen(record.lifted_at ?? "", "zh"));
    expect(html).toContain("已于");
    expect(html).not.toContain("operator");
    expect(html).not.toContain("emerald-600");
    expect(html).not.toContain(record.created_at.slice(0, 16));
  });

  it("mentions the history cap only when the response is full", () => {
    const full = Array.from({ length: 50 }, (_, index) => ({ ...record, id: index + 1 }));
    expect(screen({ history: "ready", records: full, code: "AbC" })).toContain("仅显示最近 50 条记录");
    expect(screen({ history: "ready", records: full.slice(0, 49), code: "AbC" })).not.toContain("仅显示最近 50 条记录");
  });
});

describe("unlock and copy", () => {
  it("shows a labelled gate, and a session problem is not an empty list", () => {
    const gate = screen({ phase: "unlock", reports: [] });
    expect(gate).toContain("运营");
    expect(gate).toContain("这是部署时配置的 ADMIN_SECRET，只保存在这个浏览器里，清除站点数据后需要重新输入。");
    expect(gate).toContain("运营密钥");
    expect(gate).toContain("进入");
    expect(gate).toContain('disabled=""');
    expect(gate).not.toContain("还没有人举报。");
    expect(gate).not.toContain("退出运营");

    const filled = screen({ phase: "unlock", secretInput: "secret", reports: [] });
    const enter = filled.match(/<button[^>]*>进入<\/button>/)?.[0] ?? "";
    expect(enter).not.toContain('disabled=""');

    expect(workspacePhase({ ...idleWorkspace, hasSecret: false, reportsReady: false })).toBe("unlock");
    expect(workspacePhase({ ...idleWorkspace, hasToken: false, reportsReady: false })).toBe("session");

    const session = screen({ phase: "session", reports: [] });
    expect(session).toContain("会话无效或已过期，请刷新后重试。");
    expect(session).toContain("重新加载");
    expect(session).not.toContain("还没有人举报。");
    expect(session).not.toContain("密钥不对。");
  });

  it("offers leaving moderation only after the workspace is open", () => {
    const html = screen();
    expect(html).toContain("退出运营");
    expect(html).toContain("访客举报，以及停用和恢复；每次决定会记下原因与证据。");
    expect(html).not.toContain("是谁");
    expect(html).not.toContain("注销");
    expect(html).toContain("max-w-3xl");
  });

  it("clears the secret kept in this browser", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });

    setAdminSecret("top-secret");
    expect(getAdminSecret()).toBe("top-secret");

    let notices = 0;
    const stop = subscribeAdminSecret(() => {
      notices += 1;
    });
    clearAdminSecret();
    expect(getAdminSecret()).toBe("");
    expect(notices).toBe(1);
    stop();

    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    });
    expect(() => {
      setAdminSecret("again");
      clearAdminSecret();
    }).not.toThrow();
    expect(getAdminSecret()).toBe("");
    vi.unstubAllGlobals();
  });

  it("keeps every new sentence whole in both dictionaries", () => {
    const keys = [
      "这是部署时配置的 ADMIN_SECRET，只保存在这个浏览器里，清除站点数据后需要重新输入。",
      "访客举报，以及停用和恢复；每次决定会记下原因与证据。",
      "退出运营",
      "以下为最近 200 条举报",
      "最近 200 条中的 {n} 条",
      "按原因筛选",
      "全部原因",
      "按状态筛选",
      "全部状态",
      "该链接当前已停用",
      "该链接当前未停用",
      "短链已不存在",
      "搜索短码、详情或联系方式",
      "没有匹配的举报",
      "该短链已不存在",
      "因访客举报（色情内容）而停用",
      "因访客举报（赌博）而停用",
      "因访客举报（毒品）而停用",
      "因访客举报（诈骗）而停用",
      "因访客举报（钓鱼网站）而停用",
      "因访客举报（恶意软件）而停用",
      "因访客举报（其他）而停用",
      "举报 #{id}",
      "这条短链还没有处理记录。",
      "仅显示最近 50 条记录",
      "即将停止短链 {code} 的访问。",
      "确认后，访客再打开这条短链会看到链接已停止访问，而不会看到「未找到」。",
      "确认停止访问",
      "即将恢复短链 {code} 的跳转。",
      "确认后，这条短链将恢复跳转。",
      "确认恢复访问",
      "请填写停用原因。",
      "会话无效或已过期，请刷新后重试。",
      "找不到这条短链。它可能已被所有者删除。",
      "该链接已经停止访问。",
      "该链接目前不是停止状态。",
      "操作失败，请稍后重试。",
      "请求过于频繁，请稍后重试。",
      "请求过于频繁，请在 {time} 后再试。",
      "已于 {time} 恢复访问。",
      "恢复原因",
      "处理记录",
      "短链代码",
    ] as const;

    const banned = [
      "link not found",
      "this account is not an operator",
      "not an operator",
      "link is already stopped",
      "link is not stopped",
      "a reason is required",
      "cannot reach the API",
      "not stated",
    ];

    for (const key of keys) {
      expect(zh[key]).toBe(key);
      expect(en[key]).not.toBe(key);
      for (const phrase of banned) {
        expect(en[key].toLowerCase()).not.toContain(phrase);
        expect(zh[key].toLowerCase()).not.toContain(phrase);
      }
    }
  });
});

describe("the page stays on the existing admin contract", () => {
  it("renders the unlock gate from the page when this browser has no secret", () => {
    const html = page(<ModerationPage />);
    expect(html).toContain('data-screen="unlock"');
    expect(html).toContain("运营密钥");
    expect(html).not.toContain("还没有人举报。");
  });

  it("still calls only the four admin routes, and reports only pass limit", () => {
    const src = readFileSync(new URL("../../lib/api.ts", import.meta.url), "utf8");
    const start = src.indexOf("export const adminAPI");
    const end = src.indexOf("// ========== Folders API");
    const body = src.slice(start, end);
    const paths = [...body.matchAll(/fetchAPI\(`([^`]+)`/g)].map((match) => match[1]);
    expect(paths).toEqual([
      "/api/admin/reports?limit=${limit}",
      "/api/admin/links/${encodeURIComponent(code)}/block",
      "/api/admin/links/${encodeURIComponent(code)}/unblock",
      "/api/admin/links/${encodeURIComponent(code)}/blocks",
    ]);
    expect(REPORT_LIMIT).toBe(200);

    const pageSrc = readFileSync(new URL("./Moderation.tsx", import.meta.url), "utf8");
    expect(pageSrc).toContain("adminAPI.reports(token!, REPORT_LIMIT)");
    expect(pageSrc).toContain("commitOperatorAction");
    expect(pageSrc).toContain("isOperatorDenied");
    expect(pageSrc).toContain("clearAdminSecret");
    expect(pageSrc).toContain('"admin-probe"');
    expect(pageSrc).not.toContain("not an operator");
    expect(pageSrc).not.toContain("未填写");
    expect(pageSrc).not.toContain("访客举报：");
    expect(pageSrc).not.toContain("adminAPI.block(");
    expect(pageSrc).not.toContain("adminAPI.unblock(");
    expect(pageSrc).not.toMatch(/fetch\s*\(/);
    expect(pageSrc).not.toContain("red-50");
    expect(pageSrc).not.toContain("emerald-600");
    expect(pageSrc).not.toContain("/r/");
  });
});
