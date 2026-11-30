import { Outlet } from "react-router";
import { WorldCanvas } from "./WorldCanvas";

/**
 * The product shell's sky.
 *
 * Dashboard, privacy, and the report form render inside this outlet, so the world is not torn down when
 * the page changes. The redirect route is not a child of this shell, and this file does not import three.
 */
export function SkyShell() {
  return (
    <WorldCanvas>
      <Outlet />
    </WorldCanvas>
  );
}
