import { Suspense } from "react";
import { OAuthCallbackView } from "@/components/account/OAuthCallbackView";

export const metadata = {
  title: "Вход — LONSO",
};

type Props = { params: Promise<{ provider: string }> };

export default async function OAuthCallbackPage({ params }: Props) {
  const { provider } = await params;
  return (
    <div className="mx-auto max-w-md px-6 pb-28 pt-32 md:px-12">
      <Suspense>
        <OAuthCallbackView provider={provider} />
      </Suspense>
    </div>
  );
}
