import { redirect } from "next/navigation";

/** Ruta antigua del acceso del taller: ahora el acceso es /login. */
export default function LegacyAdminPage() {
  redirect("/login");
}
