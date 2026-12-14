import { Suspense } from "react";
import { PageFallback } from "@/components/PageFallback";
import { ConceptViewForProject } from "./ConceptView";

export const metadata = { title: "Concept Gallery — BOT the Builder" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ConceptViewForProject />
    </Suspense>
  );
}
