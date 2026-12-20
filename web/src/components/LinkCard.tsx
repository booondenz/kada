import { Copy, ExternalLink, Pencil, Trash2, Check, QrCode, Download, MoreHorizontal } from "lucide-react";
import { Link } from "react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/lib/i18n";

export interface LinkItem {
  id: number;
  short_code: string;
  short_url: string;
  original_url: string;
  title: string;
  description?: string;
  click_count: number;
  is_active: boolean;
  created_at: string;
  folder_id?: number;
  folder_name?: string;
  tags?: { id: number; name: string; color: string }[];
}

interface LinkCardProps {
  link: LinkItem;
  onDelete: (id: number) => void;
  selectable?: boolean;
  selected?: boolean;
  onSelect?: (id: number, checked: boolean) => void;
}

export function LinkCard({ link, onDelete, selectable, selected, onSelect }: LinkCardProps) {
  const t = useT();
  const analyticsHref = `/dashboard/analytics?link=${link.id}`;
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [qrDataURL, setQrDataURL] = useState<string | null>(null);

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(link.short_url);
    setCopied(true);
    toast.success(t("已复制到剪贴板"));
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onDelete(link.id);
      toast.success(t("链接已删除"));
    } catch {
      toast.error(t("删除失败"));
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (showQR && !qrDataURL) {
      import("qrcode").then((QRCode) => {
        const canvas = document.createElement("canvas");
        QRCode.toCanvas(canvas, link.short_url, {
          width: 256,
          margin: 2,
          color: { dark: "#000000", light: "#ffffff" },
          errorCorrectionLevel: "M",
        });
        setQrDataURL(canvas.toDataURL("image/png"));
      });
    }
  }, [showQR, qrDataURL, link.short_url]);

  return (
    <>
      <div className={`px-4 py-3 ${selected ? "bg-accent" : ""}`}>
        <div className="flex items-start gap-3">
          {selectable && (
            <div className="pt-1">
              <Checkbox
                checked={selected}
                onCheckedChange={(value) => onSelect?.(link.id, value === true)}
                aria-label={link.title || t("未命名链接")}
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <Link to={`/dashboard/links/${link.id}`} className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <h3 className="min-w-[12ch] truncate text-sm font-medium text-foreground">
                    {link.title || t("未命名链接")}
                  </h3>
                  <Badge variant={link.is_active ? "success" : "secondary"}>
                    {link.is_active ? t("启用") : t("停用")}
                  </Badge>
                </div>
              </Link>

              <div className="flex shrink-0 items-center gap-1">
                <Link
                  to={analyticsHref}
                  title={t("点击统计")}
                  className="inline-flex items-center rounded-md px-2 py-1 text-sm font-medium tabular-nums text-foreground hover:bg-accent"
                >
                  {link.click_count.toLocaleString()}
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="hidden sm:inline-flex"
                  aria-label={t("二维码")}
                  title={t("二维码")}
                  onClick={() => setShowQR(true)}
                >
                  <QrCode className="size-4" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" aria-label={t("更多")} title={t("更多")}>
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem className="sm:hidden" onSelect={() => setShowQR(true)}>
                      <QrCode className="size-4" />
                      {t("二维码")}
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <a href={link.short_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="size-4" />
                        {t("打开链接")}
                      </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to={`/dashboard/links/${link.id}`}>
                        <Pencil className="size-4" />
                        {t("编辑")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" disabled={deleting} onSelect={() => void handleDelete()}>
                      <Trash2 className="size-4" />
                      {t("删除")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="mt-1 flex min-w-0 items-center gap-1">
              <span className="truncate font-mono text-xs text-foreground sm:text-sm">{link.short_url}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={t("复制链接")}
                title={t("复制链接")}
                onClick={handleCopy}
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              </Button>
            </div>
            <p className="mt-1 hidden truncate text-xs text-muted-foreground sm:block">{link.original_url}</p>
            {link.description ? (
              <p className="mt-1 hidden truncate text-xs text-muted-foreground sm:block">{link.description}</p>
            ) : null}
          </div>
        </div>
      </div>

      <Dialog open={showQR} onOpenChange={setShowQR}>
        <DialogContent closeLabel={t("关闭")}>
          <DialogHeader>
            <DialogTitle>{t("二维码")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-xl border border-border bg-background p-3">
              {qrDataURL ? (
                <img src={qrDataURL} alt="QR Code" width={224} height={224} />
              ) : (
                <div className="flex size-56 items-center justify-center">
                  <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                </div>
              )}
            </div>
            <p className="text-center font-mono text-sm break-all text-muted-foreground">{link.short_url}</p>
            <div className="flex w-full items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  navigator.clipboard.writeText(link.short_url);
                  toast.success(t("已复制"));
                }}
              >
                <Copy className="size-3.5" />
                {t("复制链接")}
              </Button>
              {qrDataURL ? (
                <Button asChild>
                  <a href={qrDataURL} download={`kada-qr-${link.short_code}.png`}>
                    <Download className="size-3.5" />
                    {t("下载")}
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function LinkCardPlaceholder() {
  return (
    <div className="px-4 py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-8 w-16" />
      </div>
    </div>
  );
}
