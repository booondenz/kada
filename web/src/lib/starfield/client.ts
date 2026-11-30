import { foldersAPI, linksAPI } from "@/lib/api";
import type { GroupingApi } from "./grouping";
import { STARFIELD_PAGE_SIZE } from "./model";

/**
 * The folder writes behind a gesture, through the one API client.
 *
 * Leaving a group sends `folder_id: 0`. A JSON null would mean "leave the column alone", which is the
 * opposite of moving the link out.
 */
export function groupingClient(token: string): GroupingApi {
  return {
    createFolder: async (name) => {
      const data = await foldersAPI.create(token, name);
      return { id: Number(data.folder.id) };
    },
    patchLinkFolder: async (linkId, folderId) => {
      await linksAPI.update(token, linkId, { folder_id: folderId });
    },
    deleteFolder: async (folderId) => {
      await foldersAPI.delete(token, folderId);
    },
    renameFolder: async (folderId, name) => {
      await foldersAPI.update(token, folderId, name);
    },
    listFolderLinks: async (folderId) => {
      const data = await linksAPI.list(token, 1, STARFIELD_PAGE_SIZE, "", folderId, 0, "created_desc");
      const ids = ((data.links ?? []) as { id: number }[]).map((link) => link.id);
      return { ids, totalCount: Number(data.total_count ?? ids.length) };
    },
    listFolders: async () => {
      const data = await foldersAPI.list(token);
      return ((data.folders ?? []) as { id: number; link_count?: number }[]).map((folder) => ({
        id: folder.id,
        linkCount: folder.link_count ?? 0,
      }));
    },
  };
}
