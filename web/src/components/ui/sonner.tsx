import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useTheme } from "@/lib/theme";
import { useHydrated } from "@/lib/useHydrated";

export function Toaster(props: ToasterProps) {
  const { theme } = useTheme();
  const hydrated = useHydrated();
  return (
    <Sonner
      theme={hydrated ? theme : "light"}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "group toast group-[.toaster]:bg-popover group-[.toaster]:text-popover-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
        },
      }}
      {...props}
    />
  );
}
