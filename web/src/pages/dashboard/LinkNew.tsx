import { useSearchParams } from "react-router";
import { ShortenForm } from "@/components/ShortenForm";
import { getToken } from "@/lib/auth";

export default function CreateLinkPage() {
  const [searchParams] = useSearchParams();
  const token = getToken();

  return (
    <div className="pt-2">
      <ShortenForm token={token} initialUrl={searchParams.get("url") ?? ""} />
    </div>
  );
}
