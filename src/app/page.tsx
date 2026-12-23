import { redirect } from "next/navigation";
import { ROLE_META } from "@/lib/constants";
import { requireAuthenticatedContext } from "@/services/auth.service";

export default async function HomeDispatcherPage() {
  const ctx = await requireAuthenticatedContext();
  redirect(ROLE_META[ctx.profile.role].defaultHome);
}
