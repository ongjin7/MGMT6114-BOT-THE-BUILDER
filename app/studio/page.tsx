import { Suspense } from "react";
import { PageFallback } from "@/components/PageFallback";
import { StudioView } from "./StudioView";

export const metadata = { title: "Creative Studio — BOT the Builder" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <StudioView />
    </Suspense>
  );
}
