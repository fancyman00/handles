import { Suspense } from "react";
import { ResetPasswordView } from "@/components/account/ResetPasswordView";

export const metadata = {
  title: "Сброс пароля — LONSO",
};

export default function ResetPage() {
  return (
    <div className="mx-auto max-w-md px-6 pb-28 pt-32 md:px-12">
      <Suspense>
        <ResetPasswordView />
      </Suspense>
    </div>
  );
}
