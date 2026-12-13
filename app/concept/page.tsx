import { Suspense } from "react";
import { PageFallback } from "@/components/PageFallback";
import { ConceptView } from "./ConceptView";

export const metadata = { title: "Concept Gallery — BOT the Builder" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ConceptView />
    </Suspense>
  );
}
