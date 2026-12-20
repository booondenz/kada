import { useState } from "react";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import useSWR from "swr";
import { toast } from "sonner";
import { foldersAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusRegion } from "@/components/StatusRegion";

interface FolderItem {
  id: number;
  name: string;
  link_count: number;
}

export default function FoldersPage() {
  const token = getToken();
  const t = useT();

  const { data, error, isLoading, mutate } = useSWR(
    token ? "folders" : null,
    () => foldersAPI.list(token!)
  );

  const folders: FolderItem[] = data?.folders ?? [];

  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleCreate = async () => {
    if (!token || !newName.trim()) return;
    setCreating(true);
    try {
      await foldersAPI.create(token, newName.trim());
      setNewName("");
      mutate();
      toast.success(t("文件夹已创建"));
    } catch {
      toast.error(t("创建失败"));
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (id: number) => {
    if (!token || !editingName.trim()) return;
    try {
      await foldersAPI.update(token, id, editingName.trim());
      setEditingId(null);
      setEditingName("");
      mutate();
      toast.success(t("已重命名"));
    } catch {
      toast.error(t("重命名失败"));
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    try {
      await foldersAPI.delete(token, id);
      setDeletingId(null);
      mutate();
      toast.success(t("已删除"));
    } catch {
      toast.error(t("删除失败"));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t("文件夹")} description={t("用文件夹组织你的短链接")} />

      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate();
          }}
          className="flex items-center gap-3"
        >
          <Input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("新建文件夹...")}
            maxLength={50}
          />
          <Button type="submit" size="sm" disabled={!newName.trim() || creating}>
            <Plus className="size-3.5" />
            {t("新建")}
          </Button>
        </form>
      </Card>

      {error ? (
        <StatusRegion state="error" onRetry={() => mutate()} />
      ) : isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="flex items-center gap-4 p-4">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-16" />
              </div>
            </Card>
          ))}
        </div>
      ) : folders.length === 0 ? (
        <StatusRegion state="empty" empty={t("还没有文件夹")} />
      ) : (
        <Card className="divide-y divide-border overflow-hidden p-0">
          {folders.map((f) => (
            <div key={f.id} className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                {editingId === f.id ? (
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="h-8 w-56"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(f.id);
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setEditingName("");
                        }
                      }}
                    />
                    <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => handleRename(f.id)} aria-label={t("保存")}>
                      <Check className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label={t("取消")}
                      onClick={() => {
                        setEditingId(null);
                        setEditingName("");
                      }}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <p
                      className="cursor-pointer truncate text-sm font-medium text-foreground hover:underline"
                      onClick={() => {
                        setEditingId(f.id);
                        setEditingName(f.name);
                      }}
                      title={t("点击编辑名称")}
                    >
                      {f.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {t("{f.link_count} 个链接", { "f.link_count": f.link_count })}
                    </p>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("编辑")}
                  onClick={() => {
                    setEditingId(f.id);
                    setEditingName(f.name);
                  }}
                >
                  <Pencil className="size-3.5" />
                </Button>

                {deletingId === f.id ? (
                  <div className="flex items-center gap-1.5 rounded-md bg-destructive-surface px-2 py-1">
                    <span className="text-xs text-destructive">{t("删除？")}</span>
                    <Button type="button" variant="ghost" size="icon" className="size-7" onClick={() => handleDelete(f.id)} aria-label={t("确认删除")}>
                      <Check className="size-3" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-7" onClick={() => setDeletingId(null)} aria-label={t("取消")}>
                      <X className="size-3" />
                    </Button>
                  </div>
                ) : (
                  <Button type="button" variant="ghost" size="icon" onClick={() => setDeletingId(f.id)} aria-label={t("删除")}>
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
