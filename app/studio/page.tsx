import { Suspense } from "react";
import { PageFallback } from "@/components/PageFallback";
import { StudioViewForProject } from "./StudioView";

export const metadata = { title: "Creative Studio — BOT the Builder" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <StudioViewForProject />
    </Suspense>
  );
}
