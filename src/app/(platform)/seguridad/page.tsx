import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireAuthenticatedContext } from "@/services/auth.service";
import { isEmailDeliveryConfigured } from "@/services/email.service";
import { SecuritySettingsClient } from "@/components/security/SecuritySettingsClient";

export const metadata: Metadata = {
  title: "Seguridad y Perfil",
};

export default async function SeguridadPage() {
  const ctx = await requireAuthenticatedContext();
  const supabase = await createClient();
  const { data: factorsData } = await supabase.auth.mfa.listFactors();

  const allFactors = factorsData?.all ?? [];
  const webauthnFactors = allFactors
    .filter((f) => f.factor_type === "webauthn")
    .map((f) => ({
      id: f.id,
      friendly_name: f.friendly_name,
      status: f.status,
      created_at: f.created_at,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#F2F2F2] tracking-tight">
          Seguridad y Perfil
        </h1>
        <p className="mt-1 text-sm text-[#8A8A8A]">
          Administra tus datos personales, notificaciones por correo,
          contraseña, verificación en dos pasos y llaves de acceso.
        </p>
      </div>

      <SecuritySettingsClient
        initialFullName={ctx.profile.full_name}
        initialEmailNotifications={ctx.profile.email_notifications_enabled}
        emailDeliveryConfigured={isEmailDeliveryConfigured()}
        email={ctx.email}
        role={ctx.profile.role}
        initialFactors={factorsData?.totp ?? []}
        initialWebAuthnFactors={webauthnFactors}
      />
    </div>
  );
}
