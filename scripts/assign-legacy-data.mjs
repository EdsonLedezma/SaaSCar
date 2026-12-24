// Asigna los autos e inventario que existían ANTES del modelo SaaS (sin taller)
// al taller de un usuario. Úsalo una sola vez después de `pnpm db:push`:
//
//   node scripts/assign-legacy-data.mjs correo@del-dueno.com
//
// Sin el correo solo muestra cuántos registros huérfanos hay.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const email = process.argv[2]?.trim().toLowerCase();

try {
  const [vehicles, items] = await Promise.all([
    db.vehicle.count({ where: { workshopId: null } }),
    db.inventoryItem.count({ where: { workshopId: null } }),
  ]);
  console.log(`Registros sin taller: ${vehicles} autos, ${items} refacciones de inventario.`);

  if (!email) {
    console.log("Indica el correo del dueño para asignarlos: node scripts/assign-legacy-data.mjs correo@dueno.com");
  } else {
    const user = await db.user.findUnique({ where: { email }, select: { workshopId: true, workshop: { select: { name: true } } } });
    if (!user?.workshopId) {
      console.error(`No existe un usuario con taller para ${email}. Crea la cuenta en /registro primero.`);
      process.exitCode = 1;
    } else {
      const [v, i] = await db.$transaction([
        db.vehicle.updateMany({ where: { workshopId: null }, data: { workshopId: user.workshopId } }),
        db.inventoryItem.updateMany({ where: { workshopId: null }, data: { workshopId: user.workshopId } }),
      ]);
      console.log(`Asignados ${v.count} autos y ${i.count} refacciones al taller «${user.workshop.name}».`);
    }
  }
} finally {
  await db.$disconnect();
}
