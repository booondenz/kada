/**
 * Turning a gesture into the folder writes the server already has.
 *
 * A group is a folder. Creating one and assigning two links is not one request: a folder that was
 * created stays created when a later PATCH fails, and a retry repeats only the step that failed.
 * Lines are the caller's concern — this module reports success only after the writes that make a
 * group real have all landed, and it never deletes a source folder after a partial merge.
 */

import type { DropTarget } from "./hit";

export const GROUP_FAILED = "分组失败，请重试。";
export const MERGE_INCOMPLETE = "该组还有未载入的链接，请先按该组筛选后再合并。";

export interface GroupingApi {
  createFolder: (name: string) => Promise<{ id: number }>;
  /** `folderId` is `0` to clear the folder. `null` is not a value this client sends. */
  patchLinkFolder: (linkId: number, folderId: number) => Promise<void>;
  deleteFolder: (folderId: number) => Promise<void>;
  renameFolder: (folderId: number, name: string) => Promise<void>;
  listFolderLinks: (folderId: number) => Promise<{ ids: number[]; totalCount: number }>;
  listFolders: () => Promise<Array<{ id: number; linkCount: number }>>;
}

export type GroupIntent =
  | { type: "pair"; linkIds: [number, number]; name: string }
  | { type: "join"; linkId: number; folderId: number }
  | { type: "merge"; sourceFolderId: number; targetFolderId: number }
  | { type: "leave"; linkId: number; folderId: number }
  | { type: "dissolve"; folderId: number }
  | { type: "rename"; folderId: number; name: string };

export interface GroupProgress {
  intent: GroupIntent;
  createdFolderId?: number;
  patched: number[];
  memberIds?: number[];
  deleted?: boolean;
  /** Full link_count read after a leave, from GET /api/folders. */
  folderCount?: number;
}

export interface GroupOutcome {
  ok: boolean;
  retryable: boolean;
  refused: boolean;
  message: string;
  progress: GroupProgress;
  folderId: number | null;
}

export interface DragSubject {
  id: number;
  folderId: number | null;
  grouped: boolean;
}

/**
 * The drop, translated into a write. An empty drop of an ungrouped orb is not a write.
 * Dropping onto the group the orb already belongs to is not a write either.
 */
export function intentFromDrop(
  dragged: DragSubject,
  target: DropTarget,
  targetLink: DragSubject | null,
  unnamed: string,
): GroupIntent | null {
  if (target.kind === "empty") {
    if (dragged.grouped && dragged.folderId != null) {
      return { type: "leave", linkId: dragged.id, folderId: dragged.folderId };
    }
    return null;
  }

  if (target.kind === "group") {
    if (dragged.folderId === target.folderId) return null;
    if (dragged.grouped && dragged.folderId != null) {
      return { type: "merge", sourceFolderId: dragged.folderId, targetFolderId: target.folderId };
    }
    return { type: "join", linkId: dragged.id, folderId: target.folderId };
  }

  if (!targetLink || targetLink.id === dragged.id) return null;
  if (!dragged.grouped && !targetLink.grouped) {
    return { type: "pair", linkIds: [dragged.id, targetLink.id], name: unnamed };
  }
  if (dragged.grouped && dragged.folderId != null && !targetLink.grouped) {
    return { type: "join", linkId: targetLink.id, folderId: dragged.folderId };
  }
  if (!dragged.grouped && targetLink.grouped && targetLink.folderId != null) {
    return { type: "join", linkId: dragged.id, folderId: targetLink.folderId };
  }
  if (
    dragged.grouped &&
    dragged.folderId != null &&
    targetLink.grouped &&
    targetLink.folderId != null &&
    dragged.folderId !== targetLink.folderId
  ) {
    return { type: "merge", sourceFolderId: dragged.folderId, targetFolderId: targetLink.folderId };
  }
  return null;
}

function failure(progress: GroupProgress, retryable: boolean, refused: boolean, message: string): GroupOutcome {
  return { ok: false, retryable, refused, message, progress, folderId: null };
}

function success(progress: GroupProgress, folderId: number | null): GroupOutcome {
  return { ok: true, retryable: false, refused: false, message: "", progress, folderId };
}

async function patchMissing(api: GroupingApi, progress: GroupProgress, ids: number[], folderId: number): Promise<GroupOutcome | null> {
  const patched = [...progress.patched];
  for (const id of ids) {
    if (patched.includes(id)) continue;
    try {
      await api.patchLinkFolder(id, folderId);
    } catch {
      return failure({ ...progress, patched }, true, false, GROUP_FAILED);
    }
    patched.push(id);
    progress = { ...progress, patched };
  }
  return null;
}

export function freshProgress(intent: GroupIntent): GroupProgress {
  return { intent, patched: [] };
}

export async function runGrouping(api: GroupingApi, progress: GroupProgress): Promise<GroupOutcome> {
  const intent = progress.intent;

  if (intent.type === "pair") {
    let folderId = progress.createdFolderId;
    if (folderId == null) {
      try {
        const created = await api.createFolder(intent.name);
        folderId = created.id;
        progress = { ...progress, createdFolderId: folderId };
      } catch {
        return failure(progress, true, false, GROUP_FAILED);
      }
    }
    const failed = await patchMissing(api, progress, intent.linkIds, folderId);
    if (failed) return failed;
    return success({ ...progress, createdFolderId: folderId, patched: [...intent.linkIds] }, folderId);
  }

  if (intent.type === "join") {
    const failed = await patchMissing(api, progress, [intent.linkId], intent.folderId);
    if (failed) return failed;
    return success({ ...progress, patched: [intent.linkId] }, intent.folderId);
  }

  if (intent.type === "merge") {
    let memberIds = progress.memberIds;
    if (!memberIds) {
      try {
        const listed = await api.listFolderLinks(intent.sourceFolderId);
        if (listed.totalCount > listed.ids.length) {
          return failure(progress, false, true, MERGE_INCOMPLETE);
        }
        memberIds = listed.ids;
        progress = { ...progress, memberIds };
      } catch {
        return failure(progress, true, false, GROUP_FAILED);
      }
    }
    const failed = await patchMissing(api, progress, memberIds, intent.targetFolderId);
    if (failed) return failed;
    progress = { ...progress, memberIds, patched: [...memberIds] };
    if (!progress.deleted) {
      try {
        await api.deleteFolder(intent.sourceFolderId);
      } catch {
        return failure(progress, true, false, GROUP_FAILED);
      }
      progress = { ...progress, deleted: true };
    }
    return success(progress, intent.targetFolderId);
  }

  if (intent.type === "leave") {
    const failed = await patchMissing(api, progress, [intent.linkId], 0);
    if (failed) return failed;
    progress = { ...progress, patched: progress.patched.includes(intent.linkId) ? progress.patched : [...progress.patched, intent.linkId] };

    let folderCount = progress.folderCount;
    if (folderCount == null) {
      try {
        const folders = await api.listFolders();
        const row = folders.find((folder) => folder.id === intent.folderId);
        if (!row) {
          return success({ ...progress, folderCount: 0, deleted: true }, null);
        }
        folderCount = row.linkCount;
        progress = { ...progress, folderCount };
      } catch {
        return failure(progress, true, false, GROUP_FAILED);
      }
    }

    if (folderCount >= 2) return success(progress, null);

    let remaining: number[];
    try {
      const listed = await api.listFolderLinks(intent.folderId);
      remaining = listed.ids;
    } catch {
      return failure(progress, true, false, GROUP_FAILED);
    }
    const clearFailed = await patchMissing(api, progress, remaining, 0);
    if (clearFailed) return clearFailed;
    progress = { ...progress, patched: [...new Set([...progress.patched, ...remaining])] };
    if (!progress.deleted) {
      try {
        await api.deleteFolder(intent.folderId);
      } catch {
        return failure(progress, true, false, GROUP_FAILED);
      }
      progress = { ...progress, deleted: true };
    }
    return success(progress, null);
  }

  if (intent.type === "dissolve") {
    if (!progress.deleted) {
      try {
        await api.deleteFolder(intent.folderId);
      } catch {
        return failure(progress, true, false, GROUP_FAILED);
      }
      progress = { ...progress, deleted: true };
    }
    return success(progress, null);
  }

  try {
    await api.renameFolder(intent.folderId, intent.name);
  } catch {
    return failure(progress, true, false, GROUP_FAILED);
  }
  return success(progress, intent.folderId);
}
