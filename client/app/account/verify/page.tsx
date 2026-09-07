import { Suspense } from "react";
import { VerifyEmailView } from "@/components/account/VerifyEmailView";

export const metadata = {
  title: "Подтверждение email — LONSO",
};

export default function VerifyPage() {
  return (
    <div className="mx-auto max-w-md px-6 pb-28 pt-32 md:px-12">
      <Suspense>
        <VerifyEmailView />
      </Suspense>
    </div>
  );
}
