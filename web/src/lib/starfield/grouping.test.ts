import { describe, expect, it, vi } from "vitest";
import { dropTarget } from "./hit";
import {
  GROUP_FAILED,
  MERGE_INCOMPLETE,
  freshProgress,
  intentFromDrop,
  runGrouping,
  type GroupingApi,
  type GroupProgress,
} from "./grouping";

function api(partial: Partial<GroupingApi> = {}): GroupingApi {
  return {
    createFolder: vi.fn(async () => ({ id: 50 })),
    patchLinkFolder: vi.fn(async () => undefined),
    deleteFolder: vi.fn(async () => undefined),
    renameFolder: vi.fn(async () => undefined),
    listFolderLinks: vi.fn(async () => ({ ids: [] as number[], totalCount: 0 })),
    listFolders: vi.fn(async () => []),
    ...partial,
  };
}

describe("intentFromDrop", () => {
  it("pairs two ungrouped orbs and ignores a click that never left home", () => {
    expect(
      intentFromDrop(
        { id: 1, folderId: null, grouped: false },
        { kind: "orb", id: 2 },
        { id: 2, folderId: null, grouped: false },
        "未命名分组",
      ),
    ).toEqual({ type: "pair", linkIds: [1, 2], name: "未命名分组" });

    expect(
      intentFromDrop({ id: 1, folderId: null, grouped: false }, { kind: "empty" }, null, "未命名分组"),
    ).toBeNull();
  });

  it("joins a third orb to the group under the pointer, including a drop in the gap", () => {
    const target = dropTarget(3, 40, 0, [
      { id: 1, x: 0, y: 0, r: 22, folderId: 9, grouped: true },
      { id: 2, x: 80, y: 0, r: 22, folderId: 9, grouped: true },
      { id: 3, x: 400, y: 0, r: 22, folderId: null, grouped: false },
    ]);
    expect(
      intentFromDrop({ id: 3, folderId: null, grouped: false }, target, null, "未命名分组"),
    ).toEqual({ type: "join", linkId: 3, folderId: 9 });
  });

  it("merges into the group that was dropped on, keeping that group's identity", () => {
    expect(
      intentFromDrop(
        { id: 1, folderId: 4, grouped: true },
        { kind: "group", folderId: 9 },
        null,
        "未命名分组",
      ),
    ).toEqual({ type: "merge", sourceFolderId: 4, targetFolderId: 9 });
  });

  it("leaves a grouped orb on empty space", () => {
    expect(
      intentFromDrop({ id: 1, folderId: 4, grouped: true }, { kind: "empty" }, null, "未命名分组"),
    ).toEqual({ type: "leave", linkId: 1, folderId: 4 });
  });
});

describe("runGrouping", () => {
  it("creates one folder and patches both links, and does not draw a completed group before that", async () => {
    const client = api();
    const outcome = await runGrouping(client, freshProgress({ type: "pair", linkIds: [1, 2], name: "未命名分组" }));
    expect(outcome.ok).toBe(true);
    expect(client.createFolder).toHaveBeenCalledWith("未命名分组");
    expect(client.patchLinkFolder).toHaveBeenNthCalledWith(1, 1, 50);
    expect(client.patchLinkFolder).toHaveBeenNthCalledWith(2, 2, 50);
    expect(client.deleteFolder).not.toHaveBeenCalled();
  });

  it("retries only the failed patch and does not delete the folder that was already created", async () => {
    const patch = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("no"))
      .mockResolvedValueOnce(undefined);
    const client = api({ patchLinkFolder: patch });
    const first = await runGrouping(client, freshProgress({ type: "pair", linkIds: [1, 2], name: "Untitled group" }));
    expect(first.ok).toBe(false);
    expect(first.retryable).toBe(true);
    expect(first.message).toBe(GROUP_FAILED);
    expect(first.progress.createdFolderId).toBe(50);
    expect(first.progress.patched).toEqual([1]);
    expect(client.deleteFolder).not.toHaveBeenCalled();

    const second = await runGrouping(client, first.progress);
    expect(second.ok).toBe(true);
    expect(client.createFolder).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenLastCalledWith(2, 50);
  });

  it("moves one link onto an existing folder", async () => {
    const client = api();
    const outcome = await runGrouping(client, freshProgress({ type: "join", linkId: 3, folderId: 9 }));
    expect(outcome.ok).toBe(true);
    expect(client.patchLinkFolder).toHaveBeenCalledWith(3, 9);
    expect(client.createFolder).not.toHaveBeenCalled();
  });

  it("merges every loaded member into the target and deletes the source only afterwards", async () => {
    const client = api({
      listFolderLinks: vi.fn(async () => ({ ids: [1, 2, 3], totalCount: 3 })),
    });
    const outcome = await runGrouping(
      client,
      freshProgress({ type: "merge", sourceFolderId: 4, targetFolderId: 9 }),
    );
    expect(outcome.ok).toBe(true);
    expect(outcome.folderId).toBe(9);
    expect(client.patchLinkFolder).toHaveBeenNthCalledWith(1, 1, 9);
    expect(client.patchLinkFolder).toHaveBeenNthCalledWith(2, 2, 9);
    expect(client.patchLinkFolder).toHaveBeenNthCalledWith(3, 3, 9);
    expect(client.deleteFolder).toHaveBeenCalledTimes(1);
    expect(client.deleteFolder).toHaveBeenCalledWith(4);
  });

  it("refuses a merge it cannot load completely and does not delete the source", async () => {
    const client = api({
      listFolderLinks: vi.fn(async () => ({ ids: [1], totalCount: 101 })),
    });
    const outcome = await runGrouping(
      client,
      freshProgress({ type: "merge", sourceFolderId: 4, targetFolderId: 9 }),
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.refused).toBe(true);
    expect(outcome.retryable).toBe(false);
    expect(outcome.message).toBe(MERGE_INCOMPLETE);
    expect(client.patchLinkFolder).not.toHaveBeenCalled();
    expect(client.deleteFolder).not.toHaveBeenCalled();
  });

  it("keeps the source folder when a merge patch fails", async () => {
    const client = api({
      listFolderLinks: vi.fn(async () => ({ ids: [1, 2], totalCount: 2 })),
      patchLinkFolder: vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("no")),
    });
    const outcome = await runGrouping(
      client,
      freshProgress({ type: "merge", sourceFolderId: 4, targetFolderId: 9 }),
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.retryable).toBe(true);
    expect(outcome.progress.patched).toEqual([1]);
    expect(client.deleteFolder).not.toHaveBeenCalled();
  });

  it("clears a folder with 0, then dissolves it when the full count drops below two", async () => {
    const client = api({
      listFolders: vi.fn(async () => [{ id: 4, linkCount: 1 }]),
      listFolderLinks: vi.fn(async () => ({ ids: [2], totalCount: 1 })),
    });
    const outcome = await runGrouping(client, freshProgress({ type: "leave", linkId: 1, folderId: 4 }));
    expect(outcome.ok).toBe(true);
    expect(client.patchLinkFolder).toHaveBeenNthCalledWith(1, 1, 0);
    expect(client.patchLinkFolder).toHaveBeenNthCalledWith(2, 2, 0);
    expect(client.patchLinkFolder).not.toHaveBeenCalledWith(1, null);
    expect(client.deleteFolder).toHaveBeenCalledWith(4);
  });

  it("leaves the folder in place when other members remain", async () => {
    const client = api({
      listFolders: vi.fn(async () => [{ id: 4, linkCount: 3 }]),
    });
    const outcome = await runGrouping(client, freshProgress({ type: "leave", linkId: 1, folderId: 4 }));
    expect(outcome.ok).toBe(true);
    expect(client.patchLinkFolder).toHaveBeenCalledTimes(1);
    expect(client.patchLinkFolder).toHaveBeenCalledWith(1, 0);
    expect(client.deleteFolder).not.toHaveBeenCalled();
  });

  it("dissolves by deleting the folder and does not delete links", async () => {
    const client = api();
    const outcome = await runGrouping(client, freshProgress({ type: "dissolve", folderId: 4 }));
    expect(outcome.ok).toBe(true);
    expect(client.deleteFolder).toHaveBeenCalledWith(4);
    expect(client.patchLinkFolder).not.toHaveBeenCalled();
  });

  it("renames through the folder update", async () => {
    const client = api();
    const outcome = await runGrouping(client, freshProgress({ type: "rename", folderId: 4, name: "北" }));
    expect(outcome.ok).toBe(true);
    expect(client.renameFolder).toHaveBeenCalledWith(4, "北");
  });

  it("can resume a leave that already cleared the link", async () => {
    const client = api({
      listFolders: vi.fn(async () => [{ id: 4, linkCount: 0 }]),
      listFolderLinks: vi.fn(async () => ({ ids: [], totalCount: 0 })),
    });
    const progress: GroupProgress = {
      intent: { type: "leave", linkId: 1, folderId: 4 },
      patched: [1],
    };
    const outcome = await runGrouping(client, progress);
    expect(outcome.ok).toBe(true);
    expect(client.patchLinkFolder).not.toHaveBeenCalled();
    expect(client.deleteFolder).toHaveBeenCalledWith(4);
  });
});
