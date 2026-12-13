import { Suspense } from "react";
import { PageFallback } from "@/components/PageFallback";
import { SetupView } from "./SetupView";

export const metadata = { title: "Project Setup — BOT the Builder" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <SetupView />
    </Suspense>
  );
}
