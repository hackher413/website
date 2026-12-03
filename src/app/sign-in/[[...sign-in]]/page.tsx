import { SignIn } from "@clerk/nextjs";
import { notFound } from "next/navigation";

import { authRoutesEnabled } from "@/lib/features";

export default function SignInPage() {
  if (!authRoutesEnabled) notFound();

  return (
    <main className="flex min-h-full flex-1 items-center justify-center px-4 py-16">
      <SignIn />
    </main>
  );
}
