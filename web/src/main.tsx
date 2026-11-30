import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { Toaster } from "sonner";

import { LocaleHtmlLang } from "@/components/LanguageSwitcher";
import { I18nProvider } from "@/lib/i18n/context";
import { router } from "@/router";

import "@/globals.css";

// The document is already data-theme="dark" (index.html, repeated by the head script). The bundle does
// not choose a theme.
const container = document.getElementById("root");
if (!container) {
  throw new Error("the root element is missing from index.html");
}

createRoot(container).render(
  <StrictMode>
    <I18nProvider>
      <LocaleHtmlLang />
      <RouterProvider router={router} />
      <Toaster position="top-center" richColors closeButton toastOptions={{ duration: 3000 }} />
    </I18nProvider>
  </StrictMode>
);
