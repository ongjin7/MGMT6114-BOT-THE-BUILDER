import { Suspense } from "react";
import { PageFallback } from "@/components/PageFallback";
import { Dashboard } from "./Dashboard";

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Dashboard />
    </Suspense>
  );
}
