import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLE_META } from "@/lib/constants";
import type { AppRole, TeamRow, UserProfileRow } from "@/types/database.types";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  profile: UserProfileRow;
  team: Pick<TeamRow, "id" | "name" | "slug"> | null;
  mfa: {
    currentLevel: string | null;
    nextLevel: string | null;
    hasVerifiedTotp: boolean;
    needsChallenge: boolean;
    shouldEnrollMfa: boolean;
  };
}

export async function getAuthenticatedContext(): Promise<AuthenticatedContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const [{ data: profileData }, { data: aalData }, { data: factorsData }] =
    await Promise.all([
      supabase
        .from("user_profiles")
        .select(
          "*, team:teams!user_profiles_team_id_fkey(id, name, slug)"
        )
        .eq("id", user.id)
        .single(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);

  if (!profileData) {
    return null;
  }

  const { team, ...profile } = profileData as UserProfileRow & {
    team: Pick<TeamRow, "id" | "name" | "slug"> | null;
  };

  if (!profile.is_active) {
    await supabase.auth.signOut();
    redirect("/login?error=cuenta_desactivada");
  }

  const verifiedTotpCount =
    factorsData?.totp?.filter((f) => f.status === "verified").length ?? 0;
  const hasVerifiedTotp = verifiedTotpCount > 0;
  const currentLevel = aalData?.currentLevel ?? "aal1";
  const nextLevel = aalData?.nextLevel ?? "aal1";
  const needsChallenge = nextLevel === "aal2" && currentLevel !== "aal2";
  const shouldEnrollMfa =
    !hasVerifiedTotp &&
    (profile.require_mfa ||
      profile.role === "administrador" ||
      profile.role === "supervisor");

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile,
    team: team ?? null,
    mfa: {
      currentLevel,
      nextLevel,
      hasVerifiedTotp,
      needsChallenge,
      shouldEnrollMfa,
    },
  };
}

export async function requireAuthenticatedContext(): Promise<AuthenticatedContext> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login");
  }
  if (ctx.mfa.needsChallenge) {
    redirect("/auth/mfa-verify");
  }
  return ctx;
}

export async function requireRole(
  allowedRoles: readonly AppRole[]
): Promise<AuthenticatedContext> {
  const ctx = await requireAuthenticatedContext();
  if (!allowedRoles.includes(ctx.profile.role)) {
    redirect(ROLE_META[ctx.profile.role].defaultHome);
  }
  return ctx;
}
