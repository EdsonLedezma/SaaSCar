// Crea (o promueve) la cuenta de administrador de la plataforma.
//
//   pnpm admin:create tu@correo.com "UnaContraseñaLarga" "Tu Nombre"
//
// También acepta ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME como variables de entorno
// para no dejar la contraseña en el historial de la terminal.
//
// La cuenta admin:
//  - entra a /admin (talleres, mensajería, KPIs) y puede «ver como» cualquier taller en solo lectura;
//  - tiene su propio taller de pruebas con la interfaz completa de un mecánico y SIN cobro de Stripe.
//
// El rol ADMIN solo se asigna con este script (acceso a la base de datos): el registro público
// siempre crea cuentas OWNER, así que nadie puede volverse admin registrándose con un correo.
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.argv[3] ?? process.env.ADMIN_PASSWORD ?? "";
const name = (process.argv[4] ?? process.env.ADMIN_NAME ?? "Administrador").trim();

if (!email.includes("@")) {
  console.error("Uso: pnpm admin:create correo@dominio.com \"contraseña\" \"Nombre\"");
  process.exit(1);
}

// Mismo formato que src/server/password.ts: scrypt$<sal hex>$<hash hex>
function hashPassword(value) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${crypto.scryptSync(value, salt, 64).toString("hex")}`;
}

const db = new PrismaClient();
try {
  const existing = await db.user.findUnique({ where: { email }, select: { id: true, workshopId: true } });

  if (!existing && password.length < 8) {
    console.error("La cuenta no existe: indica una contraseña de al menos 8 caracteres.");
    process.exit(1);
  }

  const workshopData = { name: "Admin · Pruebas", billingExempt: true, subscriptionStatus: "active" };

  if (!existing) {
    await db.user.create({
      data: {
        name,
        email,
        password: hashPassword(password),
        role: "ADMIN",
        workshop: { create: workshopData },
      },
    });
    console.log(`Admin creado: ${email}`);
  } else {
    await db.user.update({
      where: { id: existing.id },
      data: {
        role: "ADMIN",
        ...(password.length >= 8 ? { password: hashPassword(password) } : {}),
        workshop: existing.workshopId
          ? { update: { billingExempt: true } }
          : { create: workshopData },
      },
    });
    console.log(`Cuenta promovida a admin: ${email}${password.length >= 8 ? " (contraseña actualizada)" : ""}`);
  }
  console.log("Entra en /login: te llevará a /admin.");
} finally {
  await db.$disconnect();
}
