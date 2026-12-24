import { redirect } from "next/navigation";

import { getWorkshopAccess } from "~/server/workshop";

/** Todo /panel exige sesión. El acceso a funciones depende además de la suscripción. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const access = await getWorkshopAccess();
  if (access.state === "anonymous") redirect("/login");
  if (access.state === "no-workshop") redirect("/registro");
  return <>{children}</>;
}
