import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { IcpNotice } from "@/components/IcpNotice";
import { PublicSecurityNotice } from "@/components/PublicSecurityNotice";
import { TopBarControls } from "@/components/TopBarControls";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { reportsAPI } from "@/lib/api";
import { useT } from "@/lib/i18n";

const REASONS = ["porn", "gambling", "drugs", "fraud", "phishing", "malware", "other"] as const;

export default function ReportPage() {
  const t = useT();
  const [searchParams] = useSearchParams();

  const [code, setCode] = useState(searchParams.get("code") ?? "");
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const reasonLabel = (value: string) => {
    switch (value) {
      case "porn":
        return t("色情内容");
      case "gambling":
        return t("赌博");
      case "drugs":
        return t("毒品");
      case "fraud":
        return t("诈骗");
      case "phishing":
        return t("钓鱼网站");
      case "malware":
        return t("恶意软件");
      default:
        return t("其他");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      toast.error(t("请填写短链代码"));
      return;
    }
    if (!reason) {
      toast.error(t("请选择原因"));
      return;
    }

    setSubmitting(true);
    try {
      await reportsAPI.create({
        short_code: code.trim(),
        reason,
        detail: detail.trim(),
        contact: contact.trim() || undefined,
      });
      setDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("提交失败，请稍后重试"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <TopBarControls pinned />
      <div className="mx-auto max-w-lg">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          {t("返回首页")}
        </Link>

        <Card className="mt-6 p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("举报链接")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("如果你打开的短链接指向违规内容，请告诉我们。我们会在 24 小时内核查。")}
          </p>

          {done ? (
            <div className="mt-6 rounded-md border border-border bg-muted p-4">
              <p className="text-sm font-medium text-foreground">{t("举报已提交")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("感谢你的反馈，我们会在 24 小时内核查。")}</p>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <Field id="report-code" label={t("短链代码")}>
                <Input
                  id="report-code"
                  required
                  maxLength={20}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="abc123"
                  className="font-mono"
                />
              </Field>

              <Field id="report-reason" label={t("举报原因")}>
                <NativeSelect
                  id="report-reason"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                >
                  <option value="">{t("请选择原因")}</option>
                  {REASONS.map((value) => (
                    <option key={value} value={value}>
                      {reasonLabel(value)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              <Field id="report-detail" label={t("详细说明")}>
                <Textarea
                  id="report-detail"
                  rows={4}
                  maxLength={2000}
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder={t("请描述你看到了什么，帮助我们核查")}
                />
              </Field>

              <Field id="report-contact" label={t("联系方式（选填）")}>
                <Input
                  id="report-contact"
                  maxLength={255}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={t("邮箱或手机号，仅在需要核实时使用")}
                />
              </Field>

              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? t("提交中...") : t("提交举报")}
              </Button>
            </form>
          )}
        </Card>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <IcpNotice className="text-xs text-muted-foreground hover:text-foreground" />
          <PublicSecurityNotice className="text-xs text-muted-foreground hover:text-foreground" />
        </div>
      </div>
    </div>
  );
}
