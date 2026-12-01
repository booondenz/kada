import { useSearchParams } from "react-router";
import { ShortenForm } from "@/components/ShortenForm";
import { getToken } from "@/lib/auth";

/**
 * The same shortener as the homepage, for a URL that was already typed somewhere else.
 */
export default function CreateLinkPage() {
  const [searchParams] = useSearchParams();
  const token = getToken();

  return (
    <div className="mx-auto max-w-3xl pt-4 sm:pt-8">
      <ShortenForm token={token} initialUrl={searchParams.get("url") ?? ""} />
    </div>
  );
}
