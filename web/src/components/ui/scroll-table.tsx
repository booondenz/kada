import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Wide tables scroll inside the card. The fade on the right hints that more columns exist. */
export function ScrollTable({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <div className="overflow-x-auto">{children}</div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card to-transparent md:hidden"
      />
    </div>
  );
}
