import React from "react";
import { NavigationDrawer } from "@/components/layout/NavigationDrawer";
import { requireAuthenticatedContext } from "@/services/auth.service";
import { listMyNotifications } from "@/services/notifications.service";

export const dynamic = "force-dynamic";

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireAuthenticatedContext();
  const initialNotifications = await listMyNotifications(25);

  return (
    <NavigationDrawer
      user={{
        id: ctx.userId,
        fullName: ctx.profile.full_name,
        email: ctx.email,
        role: ctx.profile.role,
        teamName: ctx.team?.name ?? null,
        hasVerifiedTotp: ctx.mfa.hasVerifiedTotp,
        shouldEnrollMfa: ctx.mfa.shouldEnrollMfa,
      }}
      initialNotifications={initialNotifications}
    >
      {children}
    </NavigationDrawer>
  );
}
