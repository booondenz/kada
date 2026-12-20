import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

const INPUT_BASE =
  "h-9 w-full rounded-md border bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground " +
  "outline-none transition-[color,box-shadow] focus-visible:ring-[3px]";

export function inputClass(invalid = false, className?: string): string {
  return cn(
    INPUT_BASE,
    invalid
      ? "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20"
      : "border-input focus-visible:border-ring focus-visible:ring-ring/50",
    className,
  );
}
