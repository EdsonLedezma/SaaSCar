import { redirect } from "next/navigation";

import { ConsoleTopbar } from "~/components/platform/console-topbar";
import { getAdminUserId } from "~/server/workshop";

/** Consola de la plataforma: solo cuentas con rol ADMIN en la base de datos. */
export default async function AdminConsoleLayout({ children }: { children: React.ReactNode }) {
  if (!(await getAdminUserId())) redirect("/login");

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#1a1a1a]">
      <ConsoleTopbar />
      <main className="mx-auto w-full max-w-[1500px] px-5 py-10 md:px-8">{children}</main>
    </div>
  );
}
