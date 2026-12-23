"use client";

import React, {
  useCallback,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Fingerprint,
  KeyRound,
  Mail,
  QrCode,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { updatePasswordAction } from "@/actions/auth.actions";
import { updateOwnProfileAction } from "@/actions/admin.actions";
import { createClient } from "@/lib/supabase/client";
import { ROLE_META } from "@/lib/constants";
import { formatDateOnly } from "@/lib/date";
import type { AppRole } from "@/types/database.types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { PasswordStrengthInput } from "@/components/auth/PasswordStrengthInput";
import { useSnackbar } from "@/components/ui/Snackbar";
import { TextField } from "@/components/ui/TextField";

const subscribeNoop = () => () => {};
const getClientWebAuthnSupport = () =>
  typeof window !== "undefined" &&
  typeof window.PublicKeyCredential !== "undefined";
const getServerWebAuthnSupport = () => false;

interface AuthFactorItem {
  id: string;
  friendly_name?: string;
  status: string;
  created_at: string;
}

export function SecuritySettingsClient({
  initialFullName,
  initialEmailNotifications,
  emailDeliveryConfigured,
  email,
  role,
  initialFactors,
  initialWebAuthnFactors,
}: {
  initialFullName: string;
  initialEmailNotifications: boolean;
  emailDeliveryConfigured: boolean;
  email: string;
  role: AppRole;
  initialFactors: AuthFactorItem[];
  initialWebAuthnFactors: AuthFactorItem[];
}) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const supabase = createClient();

  // Profile & Email Preferences
  const [fullName, setFullName] = useState(initialFullName);
  const [emailNotifications, setEmailNotifications] = useState(
    initialEmailNotifications
  );
  const [isSavingProfile, startSavingProfile] = useTransition();

  // Password Change
  const [passwordFormKey, setPasswordFormKey] = useState(0);
  const [isSavingPassword, startSavingPassword] = useTransition();

  // MFA TOTP State
  const [factors, setFactors] = useState<AuthFactorItem[]>(initialFactors);
  const [enrollingData, setEnrollingData] = useState<{
    factorId: string;
    qrCodeDataUri: string;
    secret: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [friendlyName, setFriendlyName] = useState("Autenticador Principal");
  const [mfaBusy, setMfaBusy] = useState(false);

  // Passkeys / WebAuthn State
  const [webAuthnFactors, setWebAuthnFactors] = useState<AuthFactorItem[]>(
    initialWebAuthnFactors
  );
  const [passkeyName, setPasskeyName] = useState("Llave de este dispositivo");
  const passkeySupported = useSyncExternalStore(
    subscribeNoop,
    getClientWebAuthnSupport,
    getServerWebAuthnSupport
  );
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [unenrollTarget, setUnenrollTarget] = useState<{
    factor: AuthFactorItem;
    kind: "totp" | "webauthn";
  } | null>(null);

  const loadFactors = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp ?? []) as AuthFactorItem[]);
    const all = data?.all ?? [];
    setWebAuthnFactors(
      all
        .filter((f) => f.factor_type === "webauthn")
        .map((f) => ({
          id: f.id,
          friendly_name: f.friendly_name,
          status: f.status,
          created_at: f.created_at,
        }))
    );
  }, [supabase]);

  async function handleStartEnroll() {
    setMfaBusy(true);
    try {
      const staleUnverified = factors.filter((f) => f.status === "unverified");
      for (const stale of staleUnverified) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: friendlyName.trim() || "Autenticador Principal",
      });

      if (error || !data) {
        showSnackbar(
          "No fue posible iniciar la configuración de verificación en dos pasos.",
          "error"
        );
        return;
      }

      setEnrollingData({
        factorId: data.id,
        qrCodeDataUri: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleVerifyEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollingData) return;
    if (!/^\d{6}$/.test(verifyCode.trim())) {
      showSnackbar("Ingresa un código válido de 6 dígitos.", "error");
      return;
    }

    setMfaBusy(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrollingData.factorId,
        code: verifyCode.trim(),
      });

      if (error) {
        showSnackbar("Código incorrecto o expirado. Intenta nuevamente.", "error");
        return;
      }

      setEnrollingData(null);
      setVerifyCode("");
      await loadFactors();
      router.refresh();
      showSnackbar(
        "Verificación en dos pasos activada correctamente.",
        "success"
      );
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleRegisterPasskey(e: React.FormEvent) {
    e.preventDefault();
    if (!passkeySupported) {
      showSnackbar(
        "Tu navegador actual no soporta llaves de acceso (WebAuthn).",
        "error"
      );
      return;
    }

    setPasskeyBusy(true);
    try {
      const { error } = await supabase.auth.mfa.webauthn._register({
        friendlyName: passkeyName.trim() || "Llave de este dispositivo",
        webauthn: {
          rpId: window.location.hostname,
          rpOrigins: [window.location.origin],
        },
      });

      if (error) {
        const msg = error.message?.toLowerCase() ?? "";
        if (msg.includes("disabled") || msg.includes("not enabled")) {
          showSnackbar(
            "Las llaves de acceso (WebAuthn) deben habilitarse en la configuración de autenticación del servidor.",
            "info"
          );
        } else if (msg.includes("abort") || msg.includes("cancel")) {
          showSnackbar("Registro de llave de acceso cancelado.", "info");
        } else {
          showSnackbar(
            "No fue posible registrar la llave de acceso en este dispositivo.",
            "error"
          );
        }
        return;
      }

      setPasskeyName("Llave de este dispositivo");
      await loadFactors();
      router.refresh();
      showSnackbar("Llave de acceso (Passkey) registrada correctamente.", "success");
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function handleConfirmUnenroll() {
    if (!unenrollTarget) return;
    setMfaBusy(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({
        factorId: unenrollTarget.factor.id,
      });
      if (error) {
        showSnackbar(
          "No fue posible desvincular este método. Verifica tu sesión e intenta nuevamente.",
          "error"
        );
        return;
      }
      await supabase.auth.refreshSession();
      setUnenrollTarget(null);
      await loadFactors();
      router.refresh();
      showSnackbar(
        unenrollTarget.kind === "webauthn"
          ? "Llave de acceso eliminada."
          : "Autenticador desvinculado.",
        "info"
      );
    } finally {
      setMfaBusy(false);
    }
  }

  function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    startSavingProfile(async () => {
      const res = await updateOwnProfileAction({
        fullName,
        emailNotificationsEnabled: emailNotifications,
      });
      if (res.ok) {
        showSnackbar(res.message ?? "Perfil actualizado.", "success");
        router.refresh();
      } else {
        showSnackbar(res.error ?? "Error al guardar perfil.", "error");
      }
    });
  }

  function handlePasswordSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const formData = new FormData(formEl);

    startSavingPassword(async () => {
      const res = await updatePasswordAction(formData);
      if (res.ok) {
        formEl.reset();
        setPasswordFormKey((k) => k + 1);
        showSnackbar(res.message ?? "Contraseña actualizada.", "success");
      } else {
        showSnackbar(res.error ?? "Error al actualizar contraseña.", "error");
      }
    });
  }

  const verifiedTotpFactors = factors.filter((f) => f.status === "verified");
  const verifiedPasskeys = webAuthnFactors.filter(
    (f) => f.status === "verified"
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: 2FA TOTP + Passkeys (WebAuthn) */}
      <div className="lg:col-span-7 space-y-6">
        {/* 2FA TOTP Card */}
        <Card className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-[12px] bg-[#FF5A00]/16 text-[#FF5A00] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#F2F2F2]">
                  Verificación en dos pasos
                </h2>
                <p className="text-xs text-[#8A8A8A]">
                  Solicita un código temporal de 6 dígitos al iniciar sesión.
                </p>
              </div>
            </div>

            {verifiedTotpFactors.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#B7F000]/14 border border-[#B7F000]/35 px-3 py-1 text-xs font-medium text-[#CBFA48]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Activo
              </span>
            )}
          </div>

          {verifiedTotpFactors.length > 0 ? (
            <div className="space-y-2.5">
              {verifiedTotpFactors.map((factor) => (
                <div
                  key={factor.id}
                  className="rounded-[14px] bg-[#111111] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F2F2F2]">
                      {factor.friendly_name || "App Autenticadora"}
                    </p>
                    <p className="text-[11px] text-[#777777]">
                      Registrado el {formatDateOnly(factor.created_at)}
                    </p>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setUnenrollTarget({ factor, kind: "totp" })
                    }
                  >
                    Desvincular
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#A3A3A3] leading-relaxed">
              Vincula Google Authenticator, Authy, 1Password o Microsoft
              Authenticator para proteger tu cuenta.
            </p>
          )}

          {!enrollingData ? (
            <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1">
                <TextField
                  label="Nombre del dispositivo autenticador"
                  value={friendlyName}
                  onChange={(e) => setFriendlyName(e.target.value)}
                  placeholder="Ej. Teléfono personal"
                />
              </div>
              <Button
                variant="filled"
                loading={mfaBusy}
                leftIcon={<QrCode className="h-4 w-4" />}
                onClick={handleStartEnroll}
              >
                Configurar autenticador
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleVerifyEnrollment}
              className="rounded-[18px] bg-[#111111] border border-[#FF5A00]/35 p-5 space-y-4"
            >
              <p className="text-xs font-semibold text-[#FF8C52]">
                Paso 1: Escanea el código QR en tu app autenticadora
              </p>
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="rounded-[14px] bg-white p-2.5 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={enrollingData.qrCodeDataUri}
                    alt="Código QR para verificación en dos pasos"
                    className="h-40 w-40"
                  />
                </div>
                <div className="space-y-2 text-xs text-[#A3A3A3] min-w-0 w-full">
                  <p>
                    Si no puedes escanear el QR, ingresa manualmente esta clave:
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 rounded-[8px] bg-black/60 border border-white/10 px-2.5 py-1.5 font-mono text-[11px] text-[#F2F2F2] break-all">
                      {enrollingData.secret}
                    </code>
                    <Button
                      variant="outlined"
                      size="sm"
                      leftIcon={<Copy className="h-3.5 w-3.5" />}
                      onClick={() => {
                        navigator.clipboard?.writeText(enrollingData.secret);
                        showSnackbar("Clave copiada.", "info");
                      }}
                    >
                      Copiar
                    </Button>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-3">
                <TextField
                  label="Paso 2: Ingresa el código de 6 dígitos"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="000000"
                  inputMode="numeric"
                  maxLength={6}
                  required
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outlined"
                    size="sm"
                    disabled={mfaBusy}
                    onClick={() => {
                      setEnrollingData(null);
                      setVerifyCode("");
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    variant="filled"
                    size="sm"
                    loading={mfaBusy}
                  >
                    Activar verificación
                  </Button>
                </div>
              </div>
            </form>
          )}
        </Card>

        {/* Passkeys / WebAuthn Card */}
        <Card className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-[12px] bg-[#FF5A00]/16 text-[#FF5A00] flex items-center justify-center shrink-0">
                <Fingerprint className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#F2F2F2]">
                  Llaves de acceso (Passkeys)
                </h2>
                <p className="text-xs text-[#8A8A8A]">
                  Usa Touch ID, Face ID, Windows Hello o una llave física de
                  seguridad.
                </p>
              </div>
            </div>

            {verifiedPasskeys.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#B7F000]/14 border border-[#B7F000]/35 px-3 py-1 text-xs font-medium text-[#CBFA48]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {verifiedPasskeys.length} activa
                {verifiedPasskeys.length === 1 ? "" : "s"}
              </span>
            )}
          </div>

          {verifiedPasskeys.length > 0 ? (
            <div className="space-y-2.5">
              {verifiedPasskeys.map((pk) => (
                <div
                  key={pk.id}
                  className="rounded-[14px] bg-[#111111] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F2F2F2]">
                      {pk.friendly_name || "Llave de acceso"}
                    </p>
                    <p className="text-[11px] text-[#777777]">
                      Registrada el {formatDateOnly(pk.created_at)}
                    </p>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setUnenrollTarget({ factor: pk, kind: "webauthn" })
                    }
                  >
                    Eliminar
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#A3A3A3] leading-relaxed">
              {passkeySupported
                ? "Tu navegador es compatible con llaves de acceso biométricas y llaves físicas."
                : "Este navegador no expone soporte de llaves de acceso biométricas."}
            </p>
          )}

          <form
            onSubmit={handleRegisterPasskey}
            className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1">
              <TextField
                label="Nombre de la llave"
                value={passkeyName}
                onChange={(e) => setPasskeyName(e.target.value)}
                placeholder="Ej. MacBook Touch ID"
                disabled={passkeyBusy || !passkeySupported}
              />
            </div>
            <Button
              type="submit"
              variant="tonal"
              loading={passkeyBusy}
              disabled={!passkeySupported}
              leftIcon={<Fingerprint className="h-4 w-4" />}
            >
              Registrar Passkey
            </Button>
          </form>
        </Card>
      </div>

      {/* Right Column: Profile + Email Preferences + Password Change */}
      <div className="lg:col-span-5 space-y-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-2.5">
            <User className="h-4 w-4 text-[#FF5A00]" />
            <h2 className="text-base font-semibold text-[#F2F2F2]">
              Perfil y Notificaciones
            </h2>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <TextField
              label="Correo electrónico"
              value={email}
              disabled
              helperText={`Rol actual: ${ROLE_META[role].label}`}
            />
            <TextField
              label="Nombre completo"
              value={fullName}
              required
              disabled={isSavingProfile}
              onChange={(e) => setFullName(e.target.value)}
            />

            <div className="rounded-[14px] border border-white/10 bg-[#111111] p-3.5 space-y-2">
              <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#F2F2F2]">
                    <Mail
                      className="h-3.5 w-3.5 text-[#FF5A00]"
                      aria-hidden="true"
                    />
                    <span>Avisos por correo electrónico</span>
                  </span>
                  <span className="block text-[11px] text-[#8A8A8A]">
                    Recibe alertas cuando respondan, asignen o actualicen tus
                    tickets.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  disabled={isSavingProfile}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#FF5A00]"
                />
              </label>

              {!emailDeliveryConfigured && (
                <p className="text-[10px] text-[#777777]">
                  Tu preferencia se guarda en tu cuenta; los correos salientes
                  se activarán al configurar el proveedor de correo en el
                  servidor.
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="tonal"
              size="sm"
              loading={isSavingProfile}
            >
              Guardar cambios
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[#FF5A00]" />
            <h2 className="text-base font-semibold text-[#F2F2F2]">
              Cambiar Contraseña
            </h2>
          </div>

          <form
            key={passwordFormKey}
            onSubmit={handlePasswordSave}
            className="space-y-4"
          >
            <TextField
              name="currentPassword"
              type="password"
              label="Contraseña actual"
              placeholder="Ingresa tu contraseña actual"
              autoComplete="current-password"
              required
              disabled={isSavingPassword}
            />

            <PasswordStrengthInput
              name="password"
              label="Nueva contraseña"
              required
              disabled={isSavingPassword}
              autoComplete="new-password"
            />

            <TextField
              name="confirmPassword"
              type="password"
              label="Confirmar nueva contraseña"
              placeholder="Repite la nueva contraseña"
              autoComplete="new-password"
              required
              disabled={isSavingPassword}
            />

            <Button
              type="submit"
              variant="outlined"
              size="sm"
              loading={isSavingPassword}
            >
              Actualizar contraseña
            </Button>
          </form>
        </Card>
      </div>

      <Dialog
        open={Boolean(unenrollTarget)}
        onClose={() => setUnenrollTarget(null)}
        title={
          unenrollTarget?.kind === "webauthn"
            ? "¿Eliminar llave de acceso?"
            : "¿Desvincular autenticador?"
        }
        description={
          unenrollTarget?.kind === "webauthn"
            ? "Ya no podrás usar esta llave biométrica o física para verificar tu identidad."
            : "Tu cuenta dejará de solicitar códigos de este autenticador."
        }
        confirmLabel="Confirmar eliminación"
        confirmVariant="danger"
        loading={mfaBusy}
        onConfirm={handleConfirmUnenroll}
      />
    </div>
  );
}
