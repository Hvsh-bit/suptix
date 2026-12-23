import type { Metadata } from "next";
import { requireAuthenticatedContext } from "@/services/auth.service";
import { CreateTicketForm } from "@/components/tickets/CreateTicketForm";
import { BackButton } from "@/components/ui/back-button";

export const metadata: Metadata = {
  title: "Nuevo Ticket",
};

export default async function NuevoTicketPage() {
  await requireAuthenticatedContext();

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <BackButton href="/tickets" label="Volver al listado" />
        <div>
          <h1 className="text-2xl font-semibold text-[#F2F2F2] tracking-tight">
            Crear Nuevo Ticket
          </h1>
          <p className="mt-1 text-sm text-[#8A8A8A]">
            Completa los antecedentes para registrar tu solicitud de soporte.
          </p>
        </div>
      </div>

      <CreateTicketForm />
    </div>
  );
}
