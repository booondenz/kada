import { useState } from "react";
import { Plus, Trash2, Check, X } from "lucide-react";
import useSWR from "swr";
import { toast } from "sonner";
import { tagsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { tagInk } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusRegion } from "@/components/StatusRegion";

const TAG_COLORS = [
  "#2563EB",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
];

interface TagItem {
  id: number;
  name: string;
  color: string;
  link_count?: number;
}

export default function TagsPage() {
  const token = getToken();
  const t = useT();

  const { data, error, isLoading, mutate } = useSWR(
    token ? "tags" : null,
    () => tagsAPI.list(token!)
  );

  const tags: TagItem[] = data?.tags ?? [];

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(TAG_COLORS[0]);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleCreate = async () => {
    if (!token || !newName.trim()) return;
    setCreating(true);
    try {
      await tagsAPI.create(token, newName.trim(), newColor);
      setNewName("");
      setNewColor(TAG_COLORS[0]);
      mutate();
      toast.success(t("标签已创建"));
    } catch {
      toast.error(t("创建失败"));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    try {
      await tagsAPI.delete(token, id);
      setDeletingId(null);
      mutate();
      toast.success(t("已删除"));
    } catch {
      toast.error(t("删除失败"));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t("标签")} description={t("用标签标记和筛选链接")} />

      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate();
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <Input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("新建标签...")}
            className="min-w-[140px] flex-1"
            maxLength={30}
          />

          <div className="flex items-center gap-1.5">
            {TAG_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => setNewColor(c)}
                className={`size-5 rounded-full border border-border ${c === newColor ? "ring-2 ring-ring ring-offset-2 ring-offset-background" : ""}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <Button type="submit" size="sm" disabled={!newName.trim() || creating}>
            <Plus className="size-3.5" />
            {t("新建")}
          </Button>
        </form>
      </Card>

      {error ? (
        <StatusRegion state="error" onRetry={() => mutate()} />
      ) : isLoading ? (
        <div className="flex flex-wrap gap-2" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-20 rounded-md" />
          ))}
        </div>
      ) : tags.length === 0 ? (
        <StatusRegion state="empty" empty={t("还没有标签")} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => {
            const fill = tag.color || TAG_COLORS[0];
            return (
              <div
                key={tag.id}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium"
                style={{ backgroundColor: fill, color: tagInk(fill) }}
              >
                {tag.name}
                <span className="text-xs opacity-70">{tag.link_count ?? 0}</span>

                {deletingId === tag.id ? (
                  <span className="ml-1 inline-flex items-center gap-1">
                    <button type="button" onClick={() => handleDelete(tag.id)} title={t("确认删除")}>
                      <Check className="size-3" />
                    </button>
                    <button type="button" onClick={() => setDeletingId(null)} title={t("取消")}>
                      <X className="size-3" />
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setDeletingId(tag.id)} className="ml-1" title={t("删除标签")}>
                    <Trash2 className="size-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
