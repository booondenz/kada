import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import type { ComponentProps } from "react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Pagination({ className, ...props }: ComponentProps<"nav">) {
  return <nav role="navigation" aria-label="pagination" data-slot="pagination" className={cn("mx-auto flex w-full justify-center", className)} {...props} />;
}

export function PaginationContent({ className, ...props }: ComponentProps<"ul">) {
  return <ul data-slot="pagination-content" className={cn("flex flex-row items-center gap-1", className)} {...props} />;
}

export function PaginationItem(props: ComponentProps<"li">) {
  return <li data-slot="pagination-item" {...props} />;
}

export function PaginationLink({
  className,
  isActive,
  ...props
}: ComponentProps<"button"> & { isActive?: boolean }) {
  return (
    <button
      type="button"
      aria-current={isActive ? "page" : undefined}
      data-slot="pagination-link"
      data-active={isActive}
      className={cn(buttonClass({ variant: isActive ? "default" : "outline", size: "icon" }), className)}
      {...props}
    />
  );
}

export function PaginationPrevious({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" className={cn(buttonClass({ variant: "outline", size: "default" }), "gap-1 px-2.5", className)} {...props}>
      <ChevronLeft className="size-4" />
      {children}
    </button>
  );
}

export function PaginationNext({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" className={cn(buttonClass({ variant: "outline", size: "default" }), "gap-1 px-2.5", className)} {...props}>
      {children}
      <ChevronRight className="size-4" />
    </button>
  );
}

export function PaginationEllipsis({ className, ...props }: ComponentProps<"span">) {
  return (
    <span aria-hidden data-slot="pagination-ellipsis" className={cn("flex size-9 items-center justify-center", className)} {...props}>
      <MoreHorizontal className="size-4" />
    </span>
  );
}
