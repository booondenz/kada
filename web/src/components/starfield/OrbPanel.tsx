import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router";
import { FileText } from "lucide-react";
import { useT } from "@/lib/i18n";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { linkLabel, linkPresence, type LinkPresence, type StarLink } from "@/lib/starfield/model";
import { motionDurationMs, usePrefersReducedMotion } from "@/lib/starfield/motion";
import { orbMark } from "@/lib/starfield/favicon";

const STATUS_KEY: Record<Exclude<LinkPresence, "active">, string> = {
  blocked: "已下架",
  inactive: "已停用",
  expired: "已过期",
};

export function statusLabel(presence: LinkPresence, t: (source: string) => string): string | null {
  if (presence === "active") return null;
  return t(STATUS_KEY[presence]);
}

export function OrbFace({ link }: { link: StarLink }) {
  const t = useT();
  const mark = orbMark(link);
  const [imageReady, setImageReady] = useState(false);
  const presence = linkPresence(link);
  const status = statusLabel(presence, t);
  const letter = mark.kind === "favicon" ? mark.fallback : mark.kind === "monogram" ? mark.text : "";

  return (
    <span className="relative flex size-full items-center justify-center">
      <span className="flex size-[70%] items-center justify-center rounded-full bg-raised">
        {mark.kind === "file" ? (
          <FileText className="size-4 text-strong" aria-hidden="true" data-file-mark="" />
        ) : (
          <>
            {mark.kind === "favicon" ? (
              <img
                src={mark.url}
                alt=""
                className={`size-5 grayscale contrast-125 ${imageReady ? "" : "hidden"}`}
                onLoad={() => setImageReady(true)}
                onError={() => setImageReady(false)}
              />
            ) : null}
            {imageReady ? null : (
              <span className="text-sm font-semibold text-strong" data-monogram="">
                {letter}
              </span>
            )}
          </>
        )}
      </span>
      {status ? (
        <span className={`absolute -bottom-1 rounded px-1 text-[10px] leading-tight ${presence === "inactive" ? "text-muted" : "text-danger"}`}>
          {status}
        </span>
      ) : null}
    </span>
  );
}

interface FolderChoice {
  id: number;
  name: string;
}

/**
 * The rounded rectangle one orb opens into.
 *
 * The click count is a link to that link's analytics, not the account overview. Group actions write
 * the same folder field a drag does.
 */
export function OrbPanel({
  link,
  groupName,
  grouped,
  incomplete,
  folders,
  onClose,
  onJoin,
  onLeave,
  onDissolve,
  onRename,
  onDelete,
  onSave,
  onMove,
  onArmDrag,
  closing = false,
}: {
  link: StarLink;
  groupName: string | null;
  grouped: boolean;
  incomplete: boolean;
  folders: FolderChoice[];
  onClose: () => void;
  onJoin: (folderId: number) => void;
  onLeave: () => void;
  onDissolve: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onSave: (title: string, url: string) => void;
  onMove: () => void;
  onArmDrag: (event: React.PointerEvent<HTMLButtonElement>) => void;
  closing?: boolean;
}) {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [url, setUrl] = useState(link.original_url);
  const [joining, setJoining] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(groupName ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDissolve, setConfirmDissolve] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const node = panelRef.current?.querySelector<HTMLElement>("a, button, input");
    node?.focus();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      if (qr) {
        setQr(null);
        return;
      }
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const nodes = [...(panelRef.current?.querySelectorAll<HTMLElement>("a, button, input, select, textarea") ?? [])].filter(
      (node) => !node.hasAttribute("disabled"),
    );
    if (nodes.length === 0) return;
    const first = nodes[0]!;
    const last = nodes[nodes.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.short_url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const showQr = async () => {
    const QRCode = await import("qrcode");
    const canvas = document.createElement("canvas");
    await QRCode.toCanvas(canvas, link.short_url, { width: 256, margin: 2 });
    setQr(canvas.toDataURL("image/png"));
  };

  const choices = folders.filter((folder) => folder.id !== link.folder_id);

  return (
    <motion.div
      ref={panelRef}
      role="region"
      aria-label={linkLabel(link)}
      data-expand=""
      onKeyDown={onKeyDown}
      initial={reduced ? { x: "-50%", y: 0 } : { opacity: 0, x: "-50%", y: 8 }}
      animate={{ opacity: closing ? 0 : 1, x: "-50%", y: closing ? 6 : 0 }}
      transition={{ duration: motionDurationMs(reduced) / 1000, ease: "easeOut" }}
      data-glass-kind="expand"
      className={`glass-copy absolute left-1/2 top-full z-30 mt-2 w-72 rounded-xl p-3 text-left ${closing ? "pointer-events-none" : ""}`}
    >
      <p className="truncate text-sm font-medium text-strong">{linkLabel(link)}</p>
      <p className="mt-1 truncate text-xs text-muted">{link.short_url}</p>
      <button type="button" onClick={() => void copy()} className={buttonClass({ variant: "secondary", size: "sm", className: "mt-2" })}>
        {copied ? t("已复制") : t("复制短链")}
      </button>

      <Link
        to={`/dashboard/analytics?link=${link.id}`}
        className={`${buttonClass({ variant: "ghost", size: "sm", className: "mt-2 w-full justify-start" })}`}
      >
        {t("点击数")} {link.click_count.toLocaleString()}
      </Link>

      <div className="mt-2 flex flex-wrap gap-1">
        <a href={link.short_url} target="_blank" rel="noreferrer noopener" className={buttonClass({ variant: "secondary", size: "sm" })}>
          {t("打开短链")}
        </a>
        <button type="button" onClick={() => void showQr()} className={buttonClass({ variant: "secondary", size: "sm" })}>
          {t("二维码")}
        </button>
        <button type="button" onClick={() => setEditing((open) => !open)} className={buttonClass({ variant: "secondary", size: "sm" })}>
          {t("编辑")}
        </button>
        <button type="button" onClick={() => setConfirmDelete(true)} className={buttonClass({ variant: "ghost", size: "sm" })}>
          {t("删除")}
        </button>
      </div>

      {editing ? (
        <form
          className="mt-2 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(title, url);
            setEditing(false);
          }}
        >
          <input aria-label={t("标题")} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass(false)} />
          <input aria-label={t("目标 URL")} value={url} onChange={(event) => setUrl(event.target.value)} className={inputClass(false)} />
          <button type="submit" className={buttonClass({ size: "sm" })}>
            {t("保存修改")}
          </button>
        </form>
      ) : null}

      <div className="mt-3 space-y-2 border-t border-line pt-3">
        {grouped && groupName ? (
          <p className="text-xs text-muted">
            {t("分组名称")}: {groupName}
          </p>
        ) : null}
        {incomplete ? <p className="text-xs text-muted">{t("组内还有未显示的链接")}</p> : null}
        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={onMove} className={buttonClass({ variant: "secondary", size: "sm" })}>
            {t("移动")}
          </button>
          <button type="button" onPointerDown={onArmDrag} className={buttonClass({ variant: "secondary", size: "sm" })}>
            {t("移动以编组")}
          </button>
          <button type="button" onClick={() => setJoining((open) => !open)} className={buttonClass({ variant: "secondary", size: "sm" })}>
            {t("加入分组")}
          </button>
          {grouped ? (
            <>
              <button type="button" onClick={onLeave} className={buttonClass({ variant: "ghost", size: "sm" })}>
                {t("移出分组")}
              </button>
              <button type="button" onClick={() => setConfirmDissolve(true)} className={buttonClass({ variant: "ghost", size: "sm" })}>
                {t("解散分组")}
              </button>
              <button type="button" onClick={() => setRenaming((open) => !open)} className={buttonClass({ variant: "ghost", size: "sm" })}>
                {t("重命名分组")}
              </button>
            </>
          ) : null}
        </div>
        {joining ? (
          choices.length === 0 ? (
            <p className="text-xs text-muted">{t("没有可加入的分组")}</p>
          ) : (
            <ul className="space-y-1">
              {choices.map((folder) => (
                <li key={folder.id}>
                  <button type="button" onClick={() => onJoin(folder.id)} className={buttonClass({ variant: "ghost", size: "sm", className: "w-full justify-start" })}>
                    {folder.name}
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {renaming ? (
          <form
            className="flex gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim()) onRename(name.trim());
              setRenaming(false);
            }}
          >
            <input aria-label={t("分组名称")} value={name} onChange={(event) => setName(event.target.value)} className={inputClass(false)} />
            <button type="submit" className={buttonClass({ size: "sm" })}>
              {t("保存")}
            </button>
          </form>
        ) : null}
        <Link to={`/dashboard/links/${link.id}`} className="block text-xs text-link">
          {t("更多设置")}
        </Link>
      </div>

      {confirmDelete ? (
        <div role="alertdialog" aria-label={t("确认删除")} className="mt-3 rounded-lg border border-line bg-canvas p-2">
          <p className="text-sm text-body">{t("删除此短链？点击记录会一并删除。")}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={onDelete} className={buttonClass({ size: "sm" })}>
              {t("确认删除")}
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className={buttonClass({ variant: "ghost", size: "sm" })}>
              {t("取消")}
            </button>
          </div>
        </div>
      ) : null}

      {confirmDissolve ? (
        <div role="alertdialog" aria-label={t("确认解散")} className="mt-3 rounded-lg border border-line bg-canvas p-2">
          <p className="text-sm text-body">{t("解散此分组？链接会保留。")}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={onDissolve} className={buttonClass({ size: "sm" })}>
              {t("确认解散")}
            </button>
            <button type="button" onClick={() => setConfirmDissolve(false)} className={buttonClass({ variant: "ghost", size: "sm" })}>
              {t("取消")}
            </button>
          </div>
        </div>
      ) : null}

      {qr ? (
        <div role="dialog" aria-label={t("二维码")} className="mt-3 rounded-lg border border-line bg-canvas p-2">
          <img src={qr} alt="" className="mx-auto size-40" />
          <a href={qr} download={`${link.short_code || "kada"}.png`} className={buttonClass({ size: "sm", className: "mt-2" })}>
            {t("下载")}
          </a>
        </div>
      ) : null}
    </motion.div>
  );
}
