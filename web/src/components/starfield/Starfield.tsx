import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { ApiError, foldersAPI, linksAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { groupingClient } from "@/lib/starfield/client";
import { freshProgress, intentFromDrop, runGrouping, type GroupIntent, type GroupProgress } from "@/lib/starfield/grouping";
import { dropTarget, type HitOrb } from "@/lib/starfield/hit";
import { defaultCardBox, layoutOrbs, type Box, type PlacedOrb } from "@/lib/starfield/layout";
import { groupLines, incompleteFolderIds } from "@/lib/starfield/mst";
import {
  LONG_PRESS_MS,
  MOVE_STEP_PX,
  STARFIELD_PAGE_SIZE,
  UNNAMED_GROUP_SOURCE,
  linkLabel,
  linkMatchesQuery,
  linkPresence,
  normalizeLink,
  orbTabIndex,
  passedDragThreshold,
  type StarLink,
} from "@/lib/starfield/model";
import { BackgroundStars } from "./BackgroundStars";
import { CreateCard, type CreateDraft } from "./CreateCard";
import { OrbFace, OrbPanel, statusLabel } from "./OrbPanel";

interface FolderRow {
  id: number;
  name: string;
  link_count: number;
}

interface LiveDrag {
  id: number;
  pointerId: number;
  pointerType: string;
  originX: number;
  originY: number;
  x: number;
  y: number;
  dragging: boolean;
  timer: number | null;
}

interface MoveMode {
  id: number;
  x: number;
  y: number;
}

const DEFAULT_VIEW = { width: 960, height: 640 };

function arrowStep(key: string): { x: number; y: number } | null {
  if (key === "ArrowLeft") return { x: -MOVE_STEP_PX, y: 0 };
  if (key === "ArrowRight") return { x: MOVE_STEP_PX, y: 0 };
  if (key === "ArrowUp") return { x: 0, y: -MOVE_STEP_PX };
  if (key === "ArrowDown") return { x: 0, y: MOVE_STEP_PX };
  return null;
}

/**
 * The dashboard: a fixed dark field of short-link orbs.
 *
 * Positions are derived. A drop decides which folder a link joins, then the orb moves to the
 * place that folder hashes to. Nothing about the pixel is written to the server or to localStorage.
 */
export function Starfield() {
  const t = useT();
  const token = getToken();
  const frameRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState(DEFAULT_VIEW);
  const [cardBox, setCardBox] = useState<Box | null>(null);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState(0);
  const [tagFilter, setTagFilter] = useState(0);
  const [extras, setExtras] = useState<StarLink[]>([]);
  const [folderOverrides, setFolderOverrides] = useState<Record<number, number | null>>({});
  const [hiddenFolders, setHiddenFolders] = useState<number[]>([]);
  const [nameOverrides, setNameOverrides] = useState<Record<number, string>>({});
  const [localFolders, setLocalFolders] = useState<FolderRow[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [live, setLive] = useState<{ id: number; x: number; y: number } | null>(null);
  const [move, setMove] = useState<MoveMode | null>(null);
  const [arriveId, setArriveId] = useState<number | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retry, setRetry] = useState<GroupProgress | null>(null);
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const dragRef = useRef<LiveDrag | null>(null);

  const { data, error, isLoading, mutate } = useSWR(
    token ? ["starfield-links", folderFilter, tagFilter] : null,
    () => linksAPI.list(token!, 1, STARFIELD_PAGE_SIZE, "", folderFilter, tagFilter, "created_desc"),
  );
  const { data: folderData, mutate: mutateFolders } = useSWR(
    token ? "folders" : null,
    () => foldersAPI.list(token!),
  );

  const serverLinks = useMemo(
    () => ((data?.links ?? []) as Parameters<typeof normalizeLink>[0][]).map(normalizeLink).filter((link) => !removedIds.includes(link.id)),
    [data, removedIds],
  );

  useEffect(() => {
    setExtras((current) => current.filter((link) => !serverLinks.some((row) => row.id === link.id && row.folder_id === link.folder_id)));
    setFolderOverrides((current) => {
      const next = { ...current };
      let changed = false;
      for (const link of serverLinks) {
        if (Object.prototype.hasOwnProperty.call(next, link.id) && next[link.id] === link.folder_id) {
          delete next[link.id];
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [serverLinks]);

  const links = useMemo(() => {
    const map = new Map<number, StarLink>();
    for (const link of serverLinks) map.set(link.id, link);
    for (const extra of extras) {
      if (!map.has(extra.id)) map.set(extra.id, extra);
    }
    for (const [id, folderId] of Object.entries(folderOverrides)) {
      const link = map.get(Number(id));
      if (link) map.set(link.id, { ...link, folder_id: folderId });
    }
    return [...map.values()].filter((link) => !removedIds.includes(link.id));
  }, [serverLinks, extras, folderOverrides, removedIds]);

  const serverFolders = ((folderData?.folders ?? []) as FolderRow[]).filter((folder) => !hiddenFolders.includes(folder.id));
  const folders = useMemo(() => {
    const map = new Map<number, FolderRow>();
    for (const folder of localFolders) {
      if (!hiddenFolders.includes(folder.id)) map.set(folder.id, folder);
    }
    for (const folder of serverFolders) {
      const named = nameOverrides[folder.id] ?? folder.name;
      map.set(folder.id, { ...folder, name: named });
    }
    for (const [id, name] of Object.entries(nameOverrides)) {
      const folder = map.get(Number(id));
      if (folder) map.set(folder.id, { ...folder, name });
    }
    return [...map.values()];
  }, [localFolders, serverFolders, hiddenFolders, nameOverrides]);

  const countFor = (folderId: number | null): number => {
    if (folderId == null || hiddenFolders.includes(folderId)) return 0;
    const server = (folderData?.folders as FolderRow[] | undefined)?.find((folder) => folder.id === folderId)?.link_count ?? 0;
    const local = links.filter((link) => link.folder_id === folderId).length;
    return Math.max(server, local);
  };

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const read = () => {
      const rect = frame.getBoundingClientRect();
      if (rect.width >= 320 && rect.height >= 320) {
        setViewport({ width: rect.width, height: rect.height });
      }
      const card = cardRef.current?.getBoundingClientRect();
      if (card && card.width >= 40 && card.height >= 40) {
        setCardBox({
          x: card.left - rect.left,
          y: card.top - rect.top,
          width: card.width,
          height: card.height,
        });
      }
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(frame);
    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, []);

  const viewBox: Box = { x: 0, y: 0, width: viewport.width, height: viewport.height };
  const card = cardBox ?? defaultCardBox(viewport);
  const placed = useMemo(
    () =>
      layoutOrbs(
        links.map((link) => ({ id: link.id, folderId: link.folder_id, clicks: link.click_count })),
        links
          .map((link) => link.folder_id)
          .filter((id): id is number => id != null)
          .filter((id, index, all) => all.indexOf(id) === index)
          .map((id) => ({ id, linkCount: countFor(id) })),
        viewBox,
        card,
      ),
    // countFor closes over the latest folders and links. The memo key is the derived inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [links, folders, hiddenFolders, viewport.width, viewport.height, card.x, card.y, card.width, card.height],
  );
  const placedById = useMemo(() => new Map(placed.map((orb) => [orb.id, orb])), [placed]);

  const pointOf = (orb: PlacedOrb): { x: number; y: number } => {
    if (arriveId === orb.id) return { x: card.x + card.width / 2, y: card.y + card.height / 2 };
    if (live?.id === orb.id) return { x: live.x, y: live.y };
    if (move?.id === orb.id) return { x: move.x, y: move.y };
    return { x: orb.x, y: orb.y };
  };

  useEffect(() => {
    if (arriveId == null) return;
    const frame = requestAnimationFrame(() => setArriveId(null));
    return () => cancelAnimationFrame(frame);
  }, [arriveId]);

  const hitOrbs = (): HitOrb[] =>
    placed.map((orb) => {
      const at = pointOf(orb);
      return { id: orb.id, x: at.x, y: at.y, r: orb.r, folderId: orb.folderId, grouped: orb.grouped };
    });

  const subject = (id: number) => {
    const link = links.find((item) => item.id === id);
    const orb = placedById.get(id);
    return {
      id,
      folderId: link?.folder_id ?? null,
      grouped: orb?.grouped ?? false,
    };
  };

  const rememberFolder = (id: number, name: string) => {
    setLocalFolders((current) => (current.some((folder) => folder.id === id) ? current : [...current, { id, name, link_count: 0 }]));
    setHiddenFolders((current) => current.filter((folderId) => folderId !== id));
  };

  const applyProgress = (progress: GroupProgress) => {
    const intent = progress.intent;
    const assign = (ids: number[], folderId: number | null) => {
      setFolderOverrides((current) => {
        const next = { ...current };
        for (const id of ids) next[id] = folderId;
        return next;
      });
    };
    if (intent.type === "pair" && progress.createdFolderId != null) {
      rememberFolder(progress.createdFolderId, intent.name);
      assign(progress.patched, progress.createdFolderId);
    } else if (intent.type === "join") {
      assign(progress.patched, intent.folderId);
    } else if (intent.type === "merge") {
      assign(progress.patched, intent.targetFolderId);
      if (progress.deleted) setHiddenFolders((current) => [...current, intent.sourceFolderId]);
    } else if (intent.type === "leave") {
      assign(progress.patched, null);
      if (progress.deleted) setHiddenFolders((current) => [...current, intent.folderId]);
    } else if (intent.type === "dissolve" && progress.deleted) {
      const members = links.filter((link) => link.folder_id === intent.folderId).map((link) => link.id);
      assign(members, null);
      setHiddenFolders((current) => [...current, intent.folderId]);
    } else if (intent.type === "rename") {
      setNameOverrides((current) => ({ ...current, [intent.folderId]: intent.name }));
    }
  };

  const runIntent = async (intent: GroupIntent, progress = freshProgress(intent)) => {
    if (!token) return;
    setActionError(null);
    const outcome = await runGrouping(groupingClient(token), progress);
    applyProgress(outcome.progress);
    if (!outcome.ok) {
      setActionError(t(outcome.message));
      setRetry(outcome.retryable ? outcome.progress : null);
      return;
    }
    setRetry(null);
    setActionError(null);
    void mutate();
    void mutateFolders();
  };

  const commitAt = (id: number, x: number, y: number) => {
    const target = dropTarget(id, x, y, hitOrbs().map((orb) => (orb.id === id ? { ...orb, x: -99999, y: -99999 } : orb)));
    const dragged = subject(id);
    const targetLink = target.kind === "orb" ? subject(target.id) : null;
    const intent = intentFromDrop(dragged, target, targetLink, t(UNNAMED_GROUP_SOURCE));
    if (intent) void runIntent(intent);
  };

  const commitRef = useRef(commitAt);
  commitRef.current = commitAt;
  const expandedRef = useRef(expandedId);
  expandedRef.current = expandedId;

  const toPoint = (event: PointerEvent) => {
    const rect = frameRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const point = toPoint(event);
      const dx = point.x - drag.originX;
      const dy = point.y - drag.originY;
      if (!drag.dragging) {
        if (drag.pointerType === "touch") {
          if (passedDragThreshold(dx, dy) && drag.timer != null) {
            window.clearTimeout(drag.timer);
            drag.timer = null;
            dragRef.current = null;
          }
          return;
        }
        if (!passedDragThreshold(dx, dy)) return;
        drag.dragging = true;
        setExpandedId(null);
      }
      drag.x = point.x;
      drag.y = point.y;
      setLive({ id: drag.id, x: point.x, y: point.y });
    };
    const onUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      if (drag.timer != null) window.clearTimeout(drag.timer);
      dragRef.current = null;
      if (drag.dragging) {
        setLive(null);
        commitRef.current(drag.id, drag.x, drag.y);
        return;
      }
      setLive(null);
      if (drag.pointerType === "touch") {
        setExpandedId((current) => (current === drag.id ? null : drag.id));
      } else {
        setExpandedId(drag.id);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const beginPointer = (linkId: number, event: React.PointerEvent, immediate: boolean) => {
    if (dragRef.current) return;
    if (move) return;
    const orb = placedById.get(linkId);
    if (!orb) return;
    const rect = frameRef.current?.getBoundingClientRect();
    const point = { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
    const drag: LiveDrag = {
      id: linkId,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      originX: point.x,
      originY: point.y,
      x: point.x,
      y: point.y,
      dragging: immediate,
      timer: null,
    };
    if (immediate) {
      setExpandedId(null);
      setLive({ id: linkId, x: point.x, y: point.y });
    } else if (event.pointerType === "touch") {
      drag.timer = window.setTimeout(() => {
        const current = dragRef.current;
        if (!current || current.id !== linkId) return;
        current.dragging = true;
        current.timer = null;
        setExpandedId(null);
        setLive({ id: linkId, x: current.x, y: current.y });
      }, LONG_PRESS_MS);
    }
    dragRef.current = drag;
  };

  useEffect(() => {
    if (!move) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMove(null);
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setMove((current) => {
          if (current) commitRef.current(current.id, current.x, current.y);
          return null;
        });
        return;
      }
      const step = arrowStep(event.key);
      if (!step) return;
      event.preventDefault();
      setMove((current) => (current ? { ...current, x: current.x + step.x, y: current.y + step.y } : current));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  const ordered = [...links].sort((a, b) => a.id - b.id);
  const visibleLines = groupLines(
    placed.map((orb) => ({
      id: orb.id,
      x: pointOf(orb).x,
      y: pointOf(orb).y,
      folderId: orb.grouped ? orb.folderId : null,
      linkCount: orb.folderId == null ? 0 : countFor(orb.folderId),
    })),
  );
  const incomplete = new Set(incompleteFolderIds(
    placed.map((orb) => ({
      id: orb.id,
      x: orb.x,
      y: orb.y,
      folderId: orb.grouped ? orb.folderId : null,
      linkCount: orb.folderId == null ? 0 : countFor(orb.folderId),
    })),
  ));

  const hotFolder = live
    ? (() => {
        const target = dropTarget(live.id, live.x, live.y, hitOrbs().map((orb) => (orb.id === live.id ? { ...orb, x: -99999, y: -99999 } : orb)));
        return target.kind === "group" ? target.folderId : null;
      })()
    : null;

  const matched = ordered.filter((link) => linkMatchesQuery(link, query));
  const state = error && !data ? "error" : isLoading && !data ? "loading" : links.length === 0 ? (query || folderFilter || tagFilter ? "nomatch" : "empty") : matched.length === 0 && query ? "nomatch" : "ready";
  const hiddenCount = Math.max(0, Number(data?.total_count ?? 0) - serverLinks.length);

  const groupMembers = (folderId: number) => placed.filter((orb) => orb.grouped && orb.folderId === folderId);

  const submit = async (draft: CreateDraft) => {
    if (!token) return false;
    setCreateError(null);
    try {
      const data = await linksAPI.create(token, draft);
      const raw = (data.link ?? data) as Parameters<typeof normalizeLink>[0];
      const link = normalizeLink({ ...raw, upload_id: raw.upload_id ?? draft.upload_id ?? null });
      setExtras((current) => [...current.filter((item) => item.id !== link.id), link]);
      setArriveId(link.id);
      void mutate();
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setCreateError(t("请求过于频繁，请在 {time} 后重试。", { time: err.retryAfter ?? "" }));
      } else {
        setCreateError(err instanceof Error ? err.message : t("创建失败"));
      }
      return false;
    }
  };

  return (
    <div ref={frameRef} data-starfield="" data-state={state} className="absolute inset-0 min-h-[480px] overflow-hidden bg-subtle text-strong">
      <BackgroundStars />
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" data-constellation="">
        {visibleLines.map((line) => {
          const from = placedById.get(line.from);
          const to = placedById.get(line.to);
          if (!from || !to) return null;
          const a = pointOf(from);
          const b = pointOf(to);
          const hot = hotFolder === line.folderId;
          return (
            <line
              key={`${line.from}-${line.to}`}
              data-from={line.from}
              data-to={line.to}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="currentColor"
              strokeWidth={hot ? 2.5 : 1.25}
              className="text-line"
            />
          );
        })}
      </svg>

      {folders.map((folder) => {
            const members = groupMembers(folder.id);
            if (members.length === 0) return null;
            const xs = members.map((orb) => pointOf(orb).x);
            const ys = members.map((orb) => pointOf(orb).y - orb.r);
            const label = nameOverrides[folder.id] ?? folder.name;
            return (
              <div
                key={folder.id}
                data-group-label={folder.id}
                className="glass pointer-events-auto absolute z-10 -translate-x-1/2 rounded-full px-2 py-1 text-xs text-strong"
                style={{ left: xs.reduce((sum, value) => sum + value, 0) / xs.length, top: Math.min(...ys) - 28 }}
              >
                <span>{label}</span>
                {incomplete.has(folder.id) ? (
                  <span className="ml-2 inline-flex items-center gap-1 text-muted">
                    {t("组内还有未显示的链接")}
                    <button type="button" className="text-link" onClick={() => { setFolderFilter(folder.id); setQuery(""); }}>
                      {t("按此分组筛选")}
                    </button>
                  </span>
                ) : null}
              </div>
            );
          })}

      {ordered.map((link, index) => {
        const orb = placedById.get(link.id);
        if (!orb) return null;
        const position = pointOf(orb);
        const dimmed = query.trim() !== "" && !linkMatchesQuery(link, query);
        const presence = linkPresence(link);
        const status = statusLabel(presence, t);
        const dragging = live?.id === link.id;
        const name = linkLabel(link);
        return (
          <div
            key={link.id}
            className={`absolute z-10 ${dragging ? "" : "transition-transform duration-300 ease-out motion-reduce:transition-none"}`}
            style={{ transform: `translate(${position.x - orb.r}px, ${position.y - orb.r}px)` }}
            onPointerEnter={(event) => {
              if (event.pointerType !== "mouse" || dragRef.current?.dragging || move) return;
              setExpandedId(link.id);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== "mouse" || dragRef.current?.dragging) return;
              const next = event.relatedTarget;
              if (next instanceof Node && event.currentTarget.contains(next)) return;
              setExpandedId((current) => (current === link.id ? null : current));
            }}
          >
            <button
              type="button"
              data-orb=""
              data-orb-id={link.id}
              data-x={position.x}
              data-y={position.y}
              data-folder-id={link.folder_id ?? ""}
              data-grouped={orb.grouped ? "true" : "false"}
              data-dimmed={dimmed ? "true" : "false"}
              data-dragging={dragging ? "true" : "false"}
              data-status={presence}
              data-mark={link.upload_id ? "file" : "link"}
              tabIndex={orbTabIndex(index, activeIndex, ordered.length)}
              aria-expanded={expandedId === link.id}
              aria-label={status ? `${name}, ${status}` : name}
              onPointerDown={(event) => beginPointer(link.id, event, false)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setExpandedId(link.id);
                  return;
                }
                if (event.key === "Escape") setExpandedId((current) => (current === link.id ? null : current));
                const step = arrowStep(event.key);
                if (!step || move) return;
                if (ordered.length <= 12) return;
                event.preventDefault();
                const next = (index + (event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1) + ordered.length) % ordered.length;
                setActiveIndex(next);
                const id = ordered[next]?.id;
                frameRef.current?.querySelector<HTMLButtonElement>(`[data-orb-id="${id}"]`)?.focus();
              }}
              className={`relative rounded-full border border-line bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${dimmed ? "opacity-40" : ""} ${dragging ? "ring-2 ring-brand" : ""}`}
              style={{ width: orb.r * 2, height: orb.r * 2 }}
            >
              <OrbFace link={link} />
            </button>
            {expandedId === link.id && !dragging && !move ? (
              <OrbPanel
                link={link}
                grouped={orb.grouped}
                groupName={orb.grouped && link.folder_id ? (nameOverrides[link.folder_id] ?? folders.find((folder) => folder.id === link.folder_id)?.name ?? null) : null}
                incomplete={link.folder_id != null && incomplete.has(link.folder_id)}
                folders={folders.map((folder) => ({ id: folder.id, name: folder.name }))}
                onClose={() => {
                  setExpandedId(null);
                  frameRef.current?.querySelector<HTMLButtonElement>(`[data-orb-id="${link.id}"]`)?.focus();
                }}
                onJoin={(folderId) => {
                  setExpandedId(null);
                  void runIntent({ type: "join", linkId: link.id, folderId });
                }}
                onLeave={() => {
                  if (link.folder_id == null) return;
                  setExpandedId(null);
                  void runIntent({ type: "leave", linkId: link.id, folderId: link.folder_id });
                }}
                onDissolve={() => {
                  if (link.folder_id == null) return;
                  setExpandedId(null);
                  void runIntent({ type: "dissolve", folderId: link.folder_id });
                }}
                onRename={(next) => {
                  if (link.folder_id == null) return;
                  void runIntent({ type: "rename", folderId: link.folder_id, name: next });
                }}
                onDelete={() => {
                  if (!token) return;
                  void linksAPI.delete(token, link.id).then(() => {
                    setRemovedIds((current) => [...current, link.id]);
                    setExpandedId(null);
                    void mutate();
                  }).catch(() => {
                    setActionError(t("删除失败"));
                  });
                }}
                onSave={(title, url) => {
                  if (!token) return;
                  void linksAPI.update(token, link.id, { title, original_url: url }).then(() => {
                    setFolderOverrides((current) => ({ ...current }));
                    setExtras((current) => current.map((item) => (item.id === link.id ? { ...item, title, original_url: url } : item)));
                    void mutate();
                  }).catch(() => setActionError(t("更新失败")));
                }}
                onMove={() => {
                  setExpandedId(null);
                  setMove({ id: link.id, x: position.x, y: position.y });
                }}
                onArmDrag={(event) => {
                  event.preventDefault();
                  beginPointer(link.id, event, true);
                }}
              />
            ) : null}
          </div>
        );
      })}

      <CreateCard
        cardRef={cardRef}
        error={createError}
        folders={folders.map((folder) => ({ id: folder.id, name: folder.name }))}
        folderFilter={folderFilter}
        tagFilter={tagFilter}
        onSearch={setQuery}
        onFolderFilter={setFolderFilter}
        onTagFilter={setTagFilter}
        onSubmit={submit}
      />

      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-4">
        <div className="pointer-events-auto max-w-lg text-center text-sm">
          {state === "loading" ? <p role="status">{t("加载中...")}</p> : null}
          {state === "error" ? (
            <div role="alert">
              <p>{t("加载失败，请检查网络后重试。")}</p>
              <button type="button" className="mt-2 text-link" onClick={() => void mutate()}>
                {t("重新加载")}
              </button>
            </div>
          ) : null}
          {state === "empty" ? <p role="status">{t("还没有链接")}</p> : null}
          {state === "nomatch" ? <p role="status">{t("没有匹配的链接")}</p> : null}
          {hiddenCount > 0 ? (
            <p role="status" className="text-muted">
              {t("还有 {n} 条未显示。可以用搜索、文件夹或标签筛选，也可以从「更多」继续查看。", { n: hiddenCount })}
            </p>
          ) : null}
          {actionError ? (
            <div role="alert" className="mt-2">
              <p>{actionError}</p>
              {retry ? (
                <button type="button" className="mt-1 text-link" onClick={() => void runIntent(retry.intent, retry)}>
                  {t("重试分组")}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div aria-live="polite" className="sr-only" data-move-status="">
        {move ? t("正在移动。方向键调整位置，回车或空格放下，Esc 取消。") : live ? t("拿起") : ""}
      </div>
    </div>
  );
}
