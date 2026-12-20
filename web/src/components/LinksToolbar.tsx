import { Search, Folder, Tag, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { useT } from "@/lib/i18n";

export interface FilterOption {
  id: number;
  name: string;
  color?: string;
}

interface LinksToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  totalCount: number;
  folders: FilterOption[];
  tags: FilterOption[];
  selectedFolderId: number;
  onFolderChange: (id: number) => void;
  selectedTagId: number;
  onTagChange: (id: number) => void;
  sort: string;
  onSortChange: (sort: string) => void;
  onExport?: () => void;
}

export function LinksToolbar({
  search,
  onSearchChange,
  totalCount,
  folders,
  tags,
  selectedFolderId,
  onFolderChange,
  selectedTagId,
  onTagChange,
  sort,
  onSortChange,
  onExport,
}: LinksToolbarProps) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("搜索链接...")}
            className="pl-9"
          />
        </div>

        <div className="relative">
          <NativeSelect
            value={selectedFolderId}
            onChange={(e) => onFolderChange(Number(e.target.value))}
            className="w-auto min-w-36 pl-8"
          >
            <option value={0}>{t("全部文件夹")}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </NativeSelect>
          <Folder className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>

        <div className="relative">
          <NativeSelect
            value={selectedTagId}
            onChange={(e) => onTagChange(Number(e.target.value))}
            className="w-auto min-w-32 pl-8"
          >
            <option value={0}>{t("全部标签")}</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </NativeSelect>
          <Tag className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect value={sort} onChange={(e) => onSortChange(e.target.value)} className="w-auto">
          <option value="created_desc">{t("最新创建")}</option>
          <option value="created_asc">{t("最早创建")}</option>
          <option value="clicks_desc">{t("点击最多")}</option>
          <option value="clicks_asc">{t("点击最少")}</option>
        </NativeSelect>
        <span className="text-sm text-muted-foreground">
          {totalCount} {t("条链接")}
        </span>
        {onExport && (
          <Button type="button" variant="outline" size="sm" onClick={onExport} aria-label={t("导出 CSV")}>
            <Download className="size-4" />
            {t("导出 CSV")}
          </Button>
        )}
      </div>
    </div>
  );
}
