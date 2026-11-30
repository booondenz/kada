import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { FilingCredits } from "./FilingCredits";

/**
 * Privacy and the report form.
 *
 * Same sky and the same glass stage as a management page, without a session. The stage scrolls; the
 * camera does not.
 */
export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col bg-transparent text-strong">
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div data-glass-kind="stage" className="mx-auto max-w-3xl px-4 py-8">
            <div className="glass-copy rounded-2xl px-2 py-2">{children}</div>
          </div>
        </main>
        <FilingCredits />
      </div>
    </MotionConfig>
  );
}
