import { redirect } from "next/navigation";

import { AdminTopbar } from "~/components/admin/admin-topbar";
import { ViewAsBanner } from "~/components/platform/view-as-banner";
import { getWorkshopAccess } from "~/server/workshop";

export default async function WorkshopAppLayout({ children }: { children: React.ReactNode }) {
  const access = await getWorkshopAccess();
  if (access.state === "anonymous") redirect("/login");
  if (access.state !== "active") redirect("/panel/facturacion");

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#1a1a1a]">
      {access.viewingAs && <ViewAsBanner workshopName={access.viewingAs.workshopName} />}
      <AdminTopbar workshopName={access.workshop.name} userName={access.user.name} isAdmin={access.isAdmin} />
      <main className="mx-auto w-full max-w-[1500px] px-5 py-10 md:px-8">{children}</main>
    </div>
  );
}
