import { useState, type ReactNode } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { tokensAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollTable } from "@/components/ui/scroll-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusRegion } from "@/components/StatusRegion";
import { useT } from "@/lib/i18n";

const BASE = typeof window === "undefined" ? "https://kada.click" : window.location.origin;

/**
 * The shorten API, as `POST /api/links` actually behaves.
 *
 * The page is the contract: method, path, the fields the handler reads, the fields it writes back, and
 * the status codes it returns. It does not include a call sample. A sample would have to pick one
 * language and would drift from the handler the first time a status moved; the tables are the handler.
 *
 * A star on a request field means a successful create needs it. original_url is the exception upload_id
 * can stand in for. A star on a response field means the JSON always includes it. A star does not mean
 * the failure is a 400: validation the service returns as a plain error — a bad address, a short code,
 * an expiry, a folder — is mapped to 500. Only a body that will not bind, an upload that is not yours,
 * and a blocked category are 400. The status table says which is which.
 */

export type ApiField = {
  name: string;
  required: boolean;
  type: string;
  /** Chinese source for the format cell. Empty renders a dash. */
  format: string;
  description: string;
  /** A single example value, shown as text. Not a program. */
  example: string;
};

export type ApiStatus = {
  code: number;
  description: string;
};

export const SHORTEN_METHOD = "POST";
export const SHORTEN_PATH = "/api/links";

export const REQUEST_FIELDS: ApiField[] = [
  {
    name: "Authorization",
    required: true,
    type: "String",
    format: "Bearer <令牌>",
    description: "已签发的令牌。本页创建的以 kada_ 开头；浏览器会话的 JWT 同样可用。",
    example: "Bearer kada_…",
  },
  {
    name: "Content-Type",
    required: true,
    type: "String",
    format: "application/json",
    description: "请求体的媒体类型。",
    example: "application/json",
  },
  {
    name: "original_url",
    required: true,
    type: "String",
    format: "http:// 或 https://，最长 2048，不能指向内网",
    description: "要缩短的地址。设置了 upload_id 时改用那个文件的地址；两者都没有则创建失败。",
    example: "https://example.com",
  },
  {
    name: "upload_id",
    required: false,
    type: "Number",
    format: "正整数",
    description: "用你上传的文件作为目标。文件不存在或不属于你时返回 400。",
    example: "12",
  },
  {
    name: "short_code",
    required: false,
    type: "String",
    format: "[A-Za-z0-9_-]{4,20}",
    description: "自定义短码。省略时生成 12 位十六进制。格式不对或已被占用时创建失败。",
    example: "my-link",
  },
  {
    name: "title",
    required: false,
    type: "String",
    format: "最长 500",
    description: "标题",
    example: "Kada",
  },
  {
    name: "description",
    required: false,
    type: "String",
    format: "文本",
    description: "描述",
    example: "—",
  },
  {
    name: "image_url",
    required: false,
    type: "String",
    format: "文本",
    description: "预览图地址",
    example: "https://example.com/cover.png",
  },
  {
    name: "domain",
    required: false,
    type: "String",
    format: "最长 255，省略时为 kada.click",
    description: "短链使用的域名",
    example: "kada.click",
  },
  {
    name: "password",
    required: false,
    type: "String",
    format: "文本，超过 72 字节会截断",
    description: "访问密码。响应只返回 has_password，不返回密码。",
    example: "—",
  },
  {
    name: "expires_at",
    required: false,
    type: "String",
    format: "RFC 3339",
    description: "过期时间。格式不对时创建失败。",
    example: "2026-12-31T00:00:00Z",
  },
  {
    name: "folder_id",
    required: false,
    type: "Number",
    format: "你名下的文件夹编号",
    description: "放进这个文件夹。文件夹不是你的时创建失败。",
    example: "3",
  },
  {
    name: "tag_ids",
    required: false,
    type: "Number[]",
    format: "你名下的标签编号",
    description: "打上这些标签。不属于你的标签会被忽略。",
    example: "1, 2",
  },
  {
    name: "utm_source",
    required: false,
    type: "String",
    format: "最长 255",
    description: "营销来源",
    example: "newsletter",
  },
  {
    name: "utm_medium",
    required: false,
    type: "String",
    format: "最长 255",
    description: "营销媒介",
    example: "email",
  },
  {
    name: "utm_campaign",
    required: false,
    type: "String",
    format: "最长 255",
    description: "营销活动",
    example: "spring",
  },
  {
    name: "utm_term",
    required: false,
    type: "String",
    format: "最长 255",
    description: "营销关键词",
    example: "shoes",
  },
  {
    name: "utm_content",
    required: false,
    type: "String",
    format: "最长 255",
    description: "营销内容",
    example: "banner",
  },
  {
    name: "ios_url",
    required: false,
    type: "String",
    format: "文本",
    description: "随链接保存的 iOS 地址",
    example: "https://example.com/ios",
  },
  {
    name: "android_url",
    required: false,
    type: "String",
    format: "文本",
    description: "随链接保存的 Android 地址",
    example: "https://example.com/android",
  },
];

export const SUCCESS_FIELDS: ApiField[] = [
  {
    name: "link",
    required: true,
    type: "Object",
    format: "",
    description: "创建成功时返回的链接",
    example: "—",
  },
  {
    name: "link.id",
    required: true,
    type: "Number",
    format: "整数",
    description: "链接编号",
    example: "42",
  },
  {
    name: "link.short_code",
    required: true,
    type: "String",
    format: "[A-Za-z0-9_-]{4,20}",
    description: "短码",
    example: "a1b2c3d4e5f6",
  },
  {
    name: "link.short_url",
    required: true,
    type: "String",
    format: "https://{域名}/r/{短码}",
    description: "短链",
    example: "https://kada.click/r/a1b2c3d4e5f6",
  },
  {
    name: "link.original_url",
    required: true,
    type: "String",
    format: "http:// 或 https://",
    description: "原始地址",
    example: "https://example.com",
  },
  {
    name: "link.title",
    required: true,
    type: "String",
    format: "可为 null",
    description: "标题",
    example: "—",
  },
  {
    name: "link.description",
    required: true,
    type: "String",
    format: "可为 null",
    description: "描述",
    example: "—",
  },
  {
    name: "link.image_url",
    required: true,
    type: "String",
    format: "可为 null",
    description: "预览图地址",
    example: "—",
  },
  {
    name: "link.domain",
    required: true,
    type: "String",
    format: "",
    description: "短链使用的域名",
    example: "kada.click",
  },
  {
    name: "link.click_count",
    required: true,
    type: "Number",
    format: "整数",
    description: "点击次数。新建时为 0。",
    example: "0",
  },
  {
    name: "link.is_active",
    required: true,
    type: "Boolean",
    format: "true / false",
    description: "是否仍在跳转",
    example: "true",
  },
  {
    name: "link.blocked_at",
    required: true,
    type: "String",
    format: "RFC 3339，可为 null",
    description: "被停用的时间。新建时为 null。",
    example: "—",
  },
  {
    name: "link.blocked_reason",
    required: true,
    type: "String",
    format: "可为 null",
    description: "停用原因。新建时为 null。",
    example: "—",
  },
  {
    name: "link.expires_at",
    required: true,
    type: "String",
    format: "RFC 3339，可为 null",
    description: "过期时间。没有设置时为 null。",
    example: "—",
  },
  {
    name: "link.created_at",
    required: true,
    type: "String",
    format: "RFC 3339",
    description: "创建时间",
    example: "2026-12-01T00:00:00Z",
  },
  {
    name: "link.updated_at",
    required: true,
    type: "String",
    format: "RFC 3339",
    description: "更新时间",
    example: "2026-12-01T00:00:00Z",
  },
  {
    name: "link.folder_id",
    required: true,
    type: "Number",
    format: "可为 null",
    description: "文件夹编号。没有文件夹时为 null。",
    example: "—",
  },
  {
    name: "link.folder_name",
    required: true,
    type: "String",
    format: "可为 null",
    description: "文件夹名称。没有文件夹时为 null。",
    example: "—",
  },
  {
    name: "link.tags",
    required: true,
    type: "Array",
    format: "{id, name, color}，没有时是空数组",
    description: "标签",
    example: "—",
  },
  {
    name: "link.has_password",
    required: true,
    type: "Boolean",
    format: "true / false",
    description: "是否设置了访问密码",
    example: "false",
  },
  {
    name: "link.utm_source",
    required: false,
    type: "String",
    format: "省略时不返回",
    description: "营销来源",
    example: "newsletter",
  },
  {
    name: "link.utm_medium",
    required: false,
    type: "String",
    format: "省略时不返回",
    description: "营销媒介",
    example: "email",
  },
  {
    name: "link.utm_campaign",
    required: false,
    type: "String",
    format: "省略时不返回",
    description: "营销活动",
    example: "spring",
  },
  {
    name: "link.utm_term",
    required: false,
    type: "String",
    format: "省略时不返回",
    description: "营销关键词",
    example: "shoes",
  },
  {
    name: "link.utm_content",
    required: false,
    type: "String",
    format: "省略时不返回",
    description: "营销内容",
    example: "banner",
  },
  {
    name: "link.ios_url",
    required: false,
    type: "String",
    format: "省略时不返回",
    description: "随链接保存的 iOS 地址",
    example: "—",
  },
  {
    name: "link.android_url",
    required: false,
    type: "String",
    format: "省略时不返回",
    description: "随链接保存的 Android 地址",
    example: "—",
  },
  {
    name: "link.targets",
    required: false,
    type: "Array",
    format: "{id, url, label, weight, daily_quota, enabled, kind, expires_at, clicks}，没有目标时不返回",
    description: "分流目标。创建时通常还没有，此时不返回。",
    example: "—",
  },
];

export const FAILURE_FIELDS: ApiField[] = [
  {
    name: "error",
    required: true,
    type: "String",
    format: "文本",
    description: "错误信息",
    example: "too many requests, please try again later",
  },
  {
    name: "retry_after_seconds",
    required: false,
    type: "Number",
    format: "秒，仅 429 返回",
    description: "建议再等待的秒数",
    example: "60",
  },
];

export const STATUS_CODES: ApiStatus[] = [
  {
    code: 201,
    description: "短链已创建。响应体是 link 对象。",
  },
  {
    code: 400,
    description: "请求被拒绝：JSON 无法解析、上传的文件不存在或不属于你，或目标属于被禁止的类别。",
  },
  {
    code: 401,
    description: "没有令牌，或令牌格式不对、无效或已过期。",
  },
  {
    code: 429,
    description: "同一地址每分钟超过 120 次，或这个账号 10 分钟内创建了 5 条、一天内创建了 20 条。",
  },
  {
    code: 500,
    description:
      "创建没有完成。目标不是 http 或 https、短码不合法或已被占用、过期时间不是 RFC 3339、文件夹不存在，以及服务器内部错误，都是这个状态。",
  },
];

function dash(value: string) {
  return value === "" ? "—" : value;
}

function FieldTable({ rows, label }: { rows: ApiField[]; label: string }) {
  const t = useT();
  return (
    <>
      <div className="divide-y divide-border md:hidden" aria-labelledby={label}>
        {rows.map((row) => (
          <article key={row.name} data-field={row.name} className="space-y-2 px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-2">
              {row.required ? <span className="font-semibold text-destructive">*</span> : null}
              <code className="break-all font-mono text-sm text-foreground">{row.name}</code>
              <span className="text-xs text-muted-foreground">{row.type}</span>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              <dt className="text-muted-foreground">{t("格式")}</dt>
              <dd className="min-w-0 break-words text-foreground">{row.format ? t(row.format) : "—"}</dd>
              <dt className="text-muted-foreground">{t("说明")}</dt>
              <dd className="min-w-0 break-words text-foreground">{t(row.description)}</dd>
              <dt className="text-muted-foreground">{t("示例")}</dt>
              <dd className="min-w-0 break-all font-mono text-foreground">{dash(row.example)}</dd>
            </dl>
          </article>
        ))}
      </div>
      <div className="hidden md:block">
        <ScrollTable>
          <Table className="min-w-[56rem]" aria-labelledby={label}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 text-destructive" aria-label={t("必填")}>
                  *
                </TableHead>
                <TableHead>{t("参数名")}</TableHead>
                <TableHead>{t("字段类型")}</TableHead>
                <TableHead>{t("格式")}</TableHead>
                <TableHead>{t("说明")}</TableHead>
                <TableHead>{t("示例")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.name} data-field={row.name}>
                  <TableCell className="font-semibold text-destructive">{row.required ? "*" : ""}</TableCell>
                  <TableCell>
                    <code className="font-mono text-xs text-foreground">{row.name}</code>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{row.type}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{row.format ? t(row.format) : "—"}</TableCell>
                  <TableCell>{t(row.description)}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{dash(row.example)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollTable>
      </div>
    </>
  );
}

function DocCard({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card data-section={id} className="overflow-hidden p-0" aria-labelledby={id}>
      <h2 id={id} className="border-b border-border px-5 py-3 text-sm font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </Card>
  );
}

export default function ApiPage() {
  const t = useT();
  const token = getToken();

  const { data: tokenData, error: tokenError, mutate: mutateTokens } = useSWR(token ? "api-tokens" : null, () =>
    tokensAPI.list(token!),
  );
  const tokens = tokenData?.tokens ?? [];
  const [newTokenName, setNewTokenName] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  const createToken = async () => {
    if (!token || !newTokenName.trim()) return;
    setCreating(true);
    try {
      const data = await tokensAPI.create(token, newTokenName.trim());
      setCreated(data.token);
      setNewTokenName("");
      void mutateTokens();
      toast.success(t("Token 创建成功"));
    } catch {
      toast.error(t("创建失败"));
    } finally {
      setCreating(false);
    }
  };

  const deleteToken = async (id: number) => {
    if (!token) return;
    try {
      await tokensAPI.delete(token, id);
      void mutateTokens();
      toast.success(t("Token 已删除"));
    } catch {
      toast.error(t("删除失败"));
    }
  };

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(t("已复制"));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("API")}
        description={t("从你自己的程序创建短链。每个请求在 Authorization 头里带上 Bearer 令牌，令牌在下面创建。")}
      />

      <div>
        <h2 className="text-sm font-semibold text-foreground">{t("创建短链")}</h2>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <Badge data-method={SHORTEN_METHOD} variant="secondary" className="font-mono">
            {SHORTEN_METHOD}
          </Badge>
          <code data-path={SHORTEN_PATH} className="font-mono text-sm text-foreground">
            {BASE}
            {SHORTEN_PATH}
          </code>
        </p>
      </div>

      <DocCard id="api-request" title={t("请求参数")}>
        <FieldTable rows={REQUEST_FIELDS} label="api-request" />
      </DocCard>

      <DocCard id="api-success" title={t("响应（成功）")}>
        <FieldTable rows={SUCCESS_FIELDS} label="api-success" />
      </DocCard>

      <DocCard id="api-failure" title={t("响应（失败）")}>
        <FieldTable rows={FAILURE_FIELDS} label="api-failure" />
      </DocCard>

      <DocCard id="api-status" title={t("状态码")}>
        <div className="divide-y divide-border md:hidden" aria-labelledby="api-status">
          {STATUS_CODES.map((status) => (
            <article key={status.code} data-status={status.code} className="space-y-2 px-4 py-3">
              <Badge variant={status.code === 201 ? "success" : "destructive"} className="font-mono">
                {status.code}
              </Badge>
              <p className="break-words text-sm text-foreground">{t(status.description)}</p>
            </article>
          ))}
        </div>
        <div className="hidden md:block">
          <Table aria-labelledby="api-status">
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">{t("状态码")}</TableHead>
                <TableHead>{t("说明")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {STATUS_CODES.map((status) => (
                <TableRow key={status.code} data-status={status.code}>
                  <TableCell>
                    <Badge variant={status.code === 201 ? "success" : "destructive"} className="font-mono">
                      {status.code}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-normal">{t(status.description)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DocCard>

      <Card className="space-y-3 p-5">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{t("API 令牌")}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("令牌只显示一次，创建后请立刻复制。")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Input
            value={newTokenName}
            onChange={(e) => setNewTokenName(e.target.value)}
            placeholder={t("令牌名称")}
            className="min-w-0 flex-1"
          />
          <Button onClick={createToken} disabled={creating || !newTokenName.trim()}>
            <Plus className="size-3.5" />
            {creating ? t("创建中...") : t("新建令牌")}
          </Button>
        </div>

        {created && (
          <div className="space-y-1 rounded-md border border-border bg-muted p-3">
            <p className="text-xs text-muted-foreground">{t("新令牌（只显示这一次）")}</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">{created}</code>
              <Button type="button" variant="link" size="sm" className="h-auto px-0" onClick={() => copy(created)}>
                {t("复制")}
              </Button>
            </div>
          </div>
        )}

        {tokenError ? (
          <StatusRegion state="error" onRetry={() => mutateTokens()} />
        ) : !tokenData ? (
          <StatusRegion state="loading" />
        ) : tokens.length === 0 ? (
          <p data-state="empty" className="text-sm text-muted-foreground">{t("还没有令牌。")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {tokens.map((tok: { id: number; name: string; last_used: string | null; created_at: string }) => (
              <li key={tok.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-foreground">{tok.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {tok.last_used
                    ? t(" · 最近使用 ${date}").replace("${date}", tok.last_used.slice(0, 10))
                    : t(" · 从未使用")}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteToken(tok.id)}
                  aria-label={t("删除")}
                  title={t("删除")}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
