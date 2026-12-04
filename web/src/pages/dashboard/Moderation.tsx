import { useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { toast } from "sonner";
import { ApiError, adminAPI, type AbuseReport } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { clearAdminSecret, getAdminSecret, setAdminSecret } from "@/lib/adminSecret";
import { useI18n, useT } from "@/lib/i18n";
import { ModerationScreen } from "./ModerationScreen";
import {
  EVIDENCE_KEY,
  REPORT_LIMIT,
  commitOperatorAction,
  filterReports,
  filtersActive,
  historyPhase,
  isOperatorDenied,
  newestFirst,
  primaryAction,
  rateLimitSentence,
  reportStatus,
  selectionFromReport,
  workspacePhase,
  writeFailure,
  type ReasonFilter,
  type StatusFilter,
} from "./moderation";

export { ModerationScreen } from "./ModerationScreen";
export type { ModerationScreenProps } from "./ModerationScreen";

/**
 * The operator console: read a report, then stop or restore the short link and write down why.
 *
 * The secret is the deployment's shared password, kept in this browser. A 403 from an admin route means
 * that password was refused, which returns to the gate. It does not mean the report list is empty.
 */
export default function ModerationPage() {
  const t = useT();
  const { locale } = useI18n();
  const token = getToken();

  const [secret, setSecret] = useState(getAdminSecret);
  const [secretInput, setSecretInput] = useState("");
  const [forced, setForced] = useState<"denied" | "session" | null>(null);

  const [reasonFilter, setReasonFilter] = useState<ReasonFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [textFilter, setTextFilter] = useState("");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [confirm, setConfirm] = useState<"block" | "unblock" | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [historyCode, setHistoryCode] = useState<string | null>(null);

  const { data, error, mutate, isLoading } = useSWR(
    token && secret ? ["admin-reports", secret] : null,
    () => adminAPI.reports(token!, REPORT_LIMIT),
  );
  const {
    data: history,
    error: historyError,
    mutate: mutateHistory,
    isLoading: historyLoading,
  } = useSWR(
    token && secret && historyCode ? ["admin-blocks", historyCode, secret] : null,
    () => adminAPI.blocks(token!, historyCode!),
  );

  const reports: AbuseReport[] = data?.reports ?? [];
  const operatorDenied = isOperatorDenied(error) || isOperatorDenied(historyError) || forced === "denied";
  const phase = operatorDenied && secret
    ? "denied"
    : workspacePhase({
        hasSecret: Boolean(secret),
        hasToken: Boolean(token),
        reportsError: error,
        reportsReady: data !== undefined,
        reportsLoading: isLoading,
        historyError,
        forced,
      });

  const filter = { reason: reasonFilter, status: statusFilter, text: textFilter };
  const visible = filterReports(reports, filter);
  const selected = reports.find((report) => report.id === selectedId && report.short_code === code.trim()) ?? null;
  const records = newestFirst(history?.blocks ?? []);
  const historyState = historyPhase({
    requested: Boolean(historyCode),
    error: historyError,
    ready: history !== undefined,
    loading: historyLoading,
    count: records.length,
  });

  const describe = (failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 429) {
      const sentence = rateLimitSentence(failure.retryAfter, locale);
      return t(sentence.key, sentence.vars);
    }
    return t("操作失败，请稍后重试。");
  };

  const refresh = async () => {
    await mutate();
    if (historyCode) await mutateHistory();
  };

  const unlock = () => {
    const next = secretInput.trim();
    if (!next) return;
    setAdminSecret(next);
    setSecret(next);
    setSecretInput("");
    setForced(null);
    void globalMutate("admin-probe");
    if (next === secret) void mutate();
  };

  const exit = () => {
    clearAdminSecret();
    setSecret("");
    setForced(null);
    setSelectedId(null);
    setCode("");
    setReason("");
    setEvidence("");
    setConfirm(null);
    setReasonError(null);
    setActionError(null);
    setHistoryCode(null);
    void globalMutate("admin-probe");
  };

  const selectReport = (report: AbuseReport) => {
    const next = selectionFromReport(report);
    setSelectedId(report.id);
    setCode(next.code);
    setHistoryCode(next.code);
    setConfirm(null);
    setReasonError(null);
    setActionError(null);
    if (next.prefill) {
      setReason(t(next.reasonKey));
      setEvidence(t(EVIDENCE_KEY, { id: report.id }));
      return;
    }
    setReason("");
    setEvidence("");
  };

  const showFailure = (failure: unknown, action: "block" | "unblock") => {
    console.error("kada: moderation action failed", failure);
    const mapped = writeFailure(failure, action);
    if (mapped.type === "denied") {
      setForced("denied");
      return;
    }
    if (mapped.type === "session") {
      setForced("session");
      return;
    }
    if (mapped.type === "reason") {
      setReasonError(t("请填写停用原因。"));
      return;
    }
    if (mapped.type === "rate") {
      const sentence = rateLimitSentence(mapped.retryAfter, locale);
      setActionError(t(sentence.key, sentence.vars));
      return;
    }
    setActionError(t(mapped.key));
    if (failure instanceof ApiError && failure.status === 409) void refresh();
  };

  const confirmAction = async () => {
    if (!token || !confirm) return;
    setBusy(true);
    setReasonError(null);
    setActionError(null);
    const action = confirm;
    try {
      const result = await commitOperatorAction(adminAPI, {
        confirmed: true,
        action,
        token,
        code,
        reason,
        evidence,
      });
      if (result.outcome === "needs-reason") {
        setReasonError(t("请填写停用原因。"));
        return;
      }
      if (result.outcome !== "sent") return;
      toast.success(t(action === "block" ? "已停止该链接" : "已恢复该链接"));
      setConfirm(null);
      setReason("");
      setEvidence("");
      await refresh();
    } catch (failure) {
      showFailure(failure, action);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModerationScreen
      phase={phase}
      secretInput={secretInput}
      onSecretInput={setSecretInput}
      onUnlock={unlock}
      onExit={exit}
      onRetry={phase === "session" ? () => window.location.reload() : () => void mutate()}
      listMessage={describe(error)}
      reports={visible}
      filtering={filtersActive(filter)}
      reasonFilter={reasonFilter}
      statusFilter={statusFilter}
      textFilter={textFilter}
      onReasonFilter={setReasonFilter}
      onStatusFilter={setStatusFilter}
      onTextFilter={setTextFilter}
      selectedId={selected?.id ?? null}
      onSelect={selectReport}
      code={code}
      onCode={(value) => {
        setCode(value);
        setSelectedId((current) => {
          const row = reports.find((item) => item.id === current);
          return row && row.short_code === value ? current : null;
        });
      }}
      reason={reason}
      onReason={(value) => {
        setReason(value);
        setReasonError(null);
      }}
      evidence={evidence}
      onEvidence={setEvidence}
      primary={primaryAction(selected ? reportStatus(selected) : null)}
      onAskBlock={() => {
        if (!code.trim()) return;
        setConfirm("block");
        setReasonError(null);
        setActionError(null);
      }}
      onAskUnblock={() => {
        if (!code.trim()) return;
        setConfirm("unblock");
        setReasonError(null);
        setActionError(null);
      }}
      onAskHistory={() => {
        const next = code.trim();
        if (!next) return;
        if (next === historyCode) void mutateHistory();
        else setHistoryCode(next);
      }}
      confirm={confirm}
      onConfirm={() => void confirmAction()}
      onCancelConfirm={() => setConfirm(null)}
      reasonError={reasonError}
      actionError={actionError}
      busy={busy}
      history={phase === "unlock" || phase === "denied" || phase === "session" ? "idle" : historyState}
      historyMessage={describe(historyError)}
      onHistoryRetry={() => void mutateHistory()}
      records={records}
    />
  );
}
