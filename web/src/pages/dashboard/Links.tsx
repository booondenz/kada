import { useState, useEffect, useRef, type ReactNode } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { linksAPI, foldersAPI, tagsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { LinkCard } from "@/components/LinkCard";
import { LinksToolbar } from "@/components/LinksToolbar";
import { ShortenForm } from "@/components/ShortenForm";
import { StatusRegion } from "@/components/StatusRegion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { NativeSelect } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useT } from "@/lib/i18n";
import type { LinkItem } from "@/components/LinkCard";
import { linkScreenMode, showListSkeletons, type ScreenMode } from "@/pages/dashboard/screenState";

const PAGE_SIZE = 20;

export default function DashboardPage() {
  const t = useT();
  const token = getToken();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [folderId, setFolderId] = useState(0);
  const [tagId, setTagId] = useState(0);
  const [sort, setSort] = useState("created_desc");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchTagId, setBatchTagId] = useState<number>(0);

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(searchTimer.current);
  }, [searchInput]);

  const { data, error, mutate } = useSWR(
    token ? [`links`, page, search, folderId, tagId, sort] : null,
    () => linksAPI.list(token!, page, PAGE_SIZE, search, folderId, tagId, sort),
    { keepPreviousData: true },
  );

  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, search, folderId, tagId, sort]);

  const { data: folderData } = useSWR(
    token ? "folders" : null,
    () => foldersAPI.list(token!)
  );

  const { data: tagData } = useSWR(
    token ? "tags" : null,
    () => tagsAPI.list(token!)
  );

  const links: LinkItem[] = data?.links ?? [];
  const loaded = data !== undefined;
  const totalCount: number = data?.total_count ?? 0;
  const filtering = search !== "" || folderId !== 0 || tagId !== 0;
  const mode = linkScreenMode({ error: Boolean(error), loaded, total: totalCount, filtering });
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const folders = folderData?.folders ?? [];
  const tags = tagData?.tags ?? [];

  const handleDelete = async (id: number) => {
    if (!token) return;
    try {
      await linksAPI.delete(token, id);
      mutate();
    } catch {
      toast.error(t("删除失败"));
      throw new Error("Delete failed");
    }
  };

  const handleSelect = (id: number, checked: boolean) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const handleSelectAll = (checked: boolean) => {
    if (!checked) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(links.map(l => l.id)));
    }
  };

  const handleBatchDelete = async () => {
    if (!token || selectedIds.size === 0) return;
    try {
      await linksAPI.batchDelete(token, Array.from(selectedIds));
      toast.success(
        t("已删除 ${selectedIds.size} 条链接").replace("${selectedIds.size}", String(selectedIds.size))
      );
      setSelectedIds(new Set());
      mutate();
    } catch {
      toast.error(t("批量删除失败"));
    }
  };

  const handleExport = async () => {
    if (!token) return;
    try {
      const csv = await linksAPI.export(token);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "kada-links.csv"; a.click();
      URL.revokeObjectURL(url);
      toast.success(t("导出成功"));
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("导出失败"));
    }
  };

  const handleBatchTag = async () => {
    if (!token || selectedIds.size === 0 || batchTagId === 0) return;
    try {
      await linksAPI.batchTag(token, Array.from(selectedIds), batchTagId);
      toast.success(
        t("已为 ${selectedIds.size} 条链接添加标签").replace("${selectedIds.size}", String(selectedIds.size))
      );
      setBatchTagId(0);
      mutate();
    } catch {
      toast.error(t("批量打标签失败"));
    }
  };

  return (
    <div className="space-y-6">
      <ShortenForm
        token={token}
        onCreated={() => {
          if (page !== 1) setPage(1);
          else mutate();
        }}
      />
      {mode === "create" ? null : (
      <LinksResults
        mode={mode}
        total={loaded ? totalCount : null}
        toolbar={
          <LinksToolbar
            search={searchInput}
            onSearchChange={(v) => setSearchInput(v)}
            totalCount={totalCount}
            folders={folders}
            tags={tags}
            selectedFolderId={folderId}
            onFolderChange={(id) => { setFolderId(id); setPage(1); }}
            selectedTagId={tagId}
            onTagChange={(id) => { setTagId(id); setPage(1); }}
            sort={sort}
            onSortChange={(s) => { setSort(s); setPage(1); }}
            onExport={handleExport}
          />
        }
        create={null}
        onRetry={() => mutate()}
        empty={t("没有匹配的链接")}
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground select-none">
              <Checkbox
                checked={links.length > 0 && selectedIds.size === links.length}
                onCheckedChange={(value) => handleSelectAll(value === true)}
              />
              {t("全选")}
            </label>
            {selectedIds.size > 0 && (
              <span className="text-xs text-muted-foreground">{t("已选 {n} 条", { n: selectedIds.size })}</span>
            )}
          </div>

          <Card className="overflow-hidden p-0">
            {links.map((link, index) => (
              <div key={link.id}>
                {index > 0 ? <Separator /> : null}
                <LinkCard
                  link={link}
                  onDelete={handleDelete}
                  selectable
                  selected={selectedIds.has(link.id)}
                  onSelect={handleSelect}
                />
              </div>
            ))}
          </Card>

          {selectedIds.size > 0 && (
            <Card className="sticky bottom-0 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium text-foreground">{t("已选 {n} 条链接", { n: selectedIds.size })}</span>
              <div className="flex flex-wrap items-center gap-2">
                <NativeSelect
                  value={batchTagId}
                  onChange={(e) => setBatchTagId(Number(e.target.value))}
                  className="w-auto"
                >
                  <option value={0}>{t("添加标签...")}</option>
                  {tags.map((tag: { id: number; name: string }) => (
                    <option key={tag.id} value={tag.id}>{tag.name}</option>
                  ))}
                </NativeSelect>
                <Button type="button" onClick={handleBatchTag} disabled={batchTagId === 0} size="sm">
                  {t("批量打标签")}
                </Button>
                <Button type="button" variant="destructive" size="sm" onClick={handleBatchDelete}>
                  {t("批量删除")}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedIds(new Set())}>
                  {t("取消选择")}
                </Button>
              </div>
            </Card>
          )}

          {totalPages > 1 && (
            <Pagination className="pt-2 pb-4">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    {t("上一页")}
                  </PaginationPrevious>
                </PaginationItem>
                {generatePageNumbers(page, totalPages).map((p, i, pages) =>
                  p === null ? (
                    <PaginationItem key={pages[i - 1] === 1 ? "ellipsis-start" : "ellipsis-end"}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={p}>
                      <PaginationLink isActive={p === page} onClick={() => setPage(p)}>
                        {p}
                      </PaginationLink>
                    </PaginationItem>
                  )
                )}
                <PaginationItem>
                  <PaginationNext
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {t("下一页")}
                  </PaginationNext>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </div>
      </LinksResults>
      )}
    </div>
  );
}

export function LinksResults({
  mode,
  total,
  toolbar,
  create,
  onRetry,
  empty,
  children,
}: {
  mode: ScreenMode;
  total: number | null;
  toolbar: ReactNode;
  create: ReactNode;
  onRetry: () => void;
  empty: string;
  children: ReactNode;
}) {
  if (mode === "loading") {
    return showListSkeletons(mode, total) ? (
      <div data-skeleton="list" />
    ) : (
      <StatusRegion state="loading" />
    );
  }
  if (mode === "error") return <StatusRegion state="error" onRetry={onRetry} />;
  if (mode === "create") return <>{create}</>;
  return (
    <div className="space-y-5">
      {toolbar}
      {mode === "nomatch" ? <StatusRegion state="empty" empty={empty} /> : children}
    </div>
  );
}

function generatePageNumbers(current: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | null)[] = [1];
  if (current > 3) pages.push(null);
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
    pages.push(i);
  }
  if (current < total - 2) pages.push(null);
  pages.push(total);
  return pages;
}
