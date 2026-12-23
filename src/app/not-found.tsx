import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#090909] text-[#F2F2F2] flex items-center justify-center p-6">
      <div className="glass-panel max-w-md w-full rounded-[24px] p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-[#FF5A00]/15 border border-[#FF5A00]/35 text-[#FF5A00] flex items-center justify-center">
          <FileQuestion className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold">
          Recurso no encontrado o sin autorización
        </h1>
        <p className="text-sm text-[#A3A3A3]">
          El ticket o sección solicitada no existe o no pertenece a tu alcance
          de permisos.
        </p>
        <div className="pt-2">
          <Link href="/">
            <Button variant="filled">Volver a mi panel</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
