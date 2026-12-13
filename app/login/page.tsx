import { Suspense } from "react";
import { LoginView } from "./LoginView";

export const metadata = { title: "Sign in — BOT the Builder" };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginView />
    </Suspense>
  );
}
