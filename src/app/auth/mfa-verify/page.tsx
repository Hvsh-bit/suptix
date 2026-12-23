import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MfaVerifyForm } from "@/components/auth/MfaVerifyForm";
import { sanitizeRedirectPath } from "@/lib/security/csrf";

export const metadata: Metadata = {
  title: "Verificación MFA TOTP",
};

export default async function MfaVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const safeNext = sanitizeRedirectPath(params.next, "/");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: aalData }, { data: factorsData }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);

  if (aalData?.currentLevel === "aal2") {
    redirect(safeNext);
  }

  const verifiedFactor = factorsData?.totp?.find(
    (factor) => factor.status === "verified"
  );

  if (!verifiedFactor) {
    redirect(safeNext);
  }

  return (
    <main className="relative min-h-screen bg-[#090909] text-[#F2F2F2] flex items-center justify-center p-4 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-10%] left-1/2 -translate-x-1/2 h-80 w-80 rounded-full bg-[#FF5A00]/14 blur-[120px]"
      />
      <div className="relative z-10 w-full flex justify-center">
        <MfaVerifyForm
          factorId={verifiedFactor.id}
          friendlyName={verifiedFactor.friendly_name}
          nextPath={safeNext}
        />
      </div>
    </main>
  );
}
