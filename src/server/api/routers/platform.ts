import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { createTRPCRouter, platformAdminProcedure } from "~/server/api/trpc";
import { partsCost, profit } from "~/lib/vehicle-finance";
import { createSenderProfile } from "~/server/sent";

const DAY_MS = 86_400_000;

/**
 * Panel de administración de la plataforma: talleres registrados, su actividad y su consumo de mensajes.
 * Todo se calcula sobre los datos operativos (autos, piezas, entregas) y la bitácora `MessageLog`,
 * de modo que los rankings futuros (rendimiento, costos promedio, autos más rentables) salen de la misma base.
 */
export const platformRouter = createTRPCRouter({
  overview: platformAdminProcedure.query(async ({ ctx }) => {
    const since = new Date(Date.now() - 30 * DAY_MS);
    const [workshops, vehicles, delivered, messages, messages30] = await Promise.all([
      ctx.db.workshop.groupBy({ by: ["subscriptionStatus"], _count: { _all: true } }),
      ctx.db.vehicle.count({ where: { workshopId: { not: null } } }),
      ctx.db.vehicle.count({ where: { workshopId: { not: null }, status: "DELIVERED" } }),
      ctx.db.messageLog.count(),
      ctx.db.messageLog.count({ where: { createdAt: { gte: since } } }),
    ]);
    const bySubscription = Object.fromEntries(workshops.map((w) => [w.subscriptionStatus, w._count._all]));
    return {
      workshops: workshops.reduce((s, w) => s + w._count._all, 0),
      paying: (bySubscription.active ?? 0) + (bySubscription.trialing ?? 0),
      bySubscription,
      vehicles,
      delivered,
      messages,
      messages30,
    };
  }),

  /** Una fila por taller con sus KPIs operativos y de mensajería. */
  workshops: platformAdminProcedure.query(async ({ ctx }) => {
    const since = new Date(Date.now() - 30 * DAY_MS);
    const [workshops, vehicles, logs, logs30] = await Promise.all([
      ctx.db.workshop.findMany({
        orderBy: { createdAt: "desc" },
        include: { users: { select: { name: true, email: true, role: true }, take: 1, orderBy: { createdAt: "asc" } } },
      }),
      ctx.db.vehicle.findMany({
        where: { workshopId: { not: null } },
        select: {
          workshopId: true,
          status: true,
          laborCost: true,
          chargedTotal: true,
          customerRating: true,
          updatedAt: true,
          parts: { select: { unitCost: true, unitPrice: true, quantity: true } },
        },
      }),
      ctx.db.messageLog.groupBy({ by: ["workshopId", "status"], _count: { _all: true } }),
      ctx.db.messageLog.groupBy({ by: ["workshopId"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    ]);

    return workshops.map((w) => {
      const own = vehicles.filter((v) => v.workshopId === w.id);
      const delivered = own.filter((v) => v.status === "DELIVERED");
      const results = delivered.map((v) => profit(v.parts, v.laborCost, v.chargedTotal));
      const ratings = delivered.map((v) => v.customerRating).filter((r): r is number => r != null);
      const messageRows = logs.filter((l) => l.workshopId === w.id);
      const count = (...statuses: string[]) =>
        messageRows.filter((l) => statuses.includes(l.status)).reduce((s, l) => s + l._count._all, 0);
      const lastActivity = own.reduce<Date | null>((max, v) => (!max || v.updatedAt > max ? v.updatedAt : max), null);

      return {
        id: w.id,
        name: w.name,
        createdAt: w.createdAt,
        owner: w.users[0] ?? null,
        subscriptionStatus: w.subscriptionStatus,
        billingExempt: w.billingExempt,
        sentProfileId: w.sentProfileId,
        whatsappStatus: w.whatsappStatus,
        whatsappPhone: w.whatsappPhone,
        lastActivity,
        vehicles: own.length,
        activeVehicles: own.length - delivered.length,
        deliveredVehicles: delivered.length,
        invested: own.reduce((s, v) => s + partsCost(v.parts), 0),
        revenue: results.reduce((s, r) => s + r.revenue, 0),
        profit: results.reduce((s, r) => s + r.profit, 0),
        averageTicket: delivered.length ? results.reduce((s, r) => s + r.revenue, 0) / delivered.length : null,
        averageRating: ratings.length ? ratings.reduce((s, r) => s + r, 0) / ratings.length : null,
        messages: messageRows.reduce((s, l) => s + l._count._all, 0),
        messages30: logs30.find((l) => l.workshopId === w.id)?._count._all ?? 0,
        messagesDelivered: count("DELIVERED", "READ"),
        messagesFailed: count("FAILED", "BLOCKED"),
      };
    });
  }),

  /** Consumo de mensajes por taller (tipo y estado) y serie diaria de los últimos 30 días. */
  messaging: platformAdminProcedure.query(async ({ ctx }) => {
    const since = new Date(Date.now() - 29 * DAY_MS);
    since.setHours(0, 0, 0, 0);
    const [workshops, byKind, byRoute, recent] = await Promise.all([
      ctx.db.workshop.findMany({ select: { id: true, name: true } }),
      ctx.db.messageLog.groupBy({ by: ["workshopId", "kind"], _count: { _all: true } }),
      ctx.db.messageLog.groupBy({ by: ["workshopId", "route", "sandbox"], _count: { _all: true } }),
      ctx.db.messageLog.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
    ]);

    const perDay = new Map<string, number>();
    for (let i = 0; i < 30; i++) perDay.set(new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10), 0);
    for (const r of recent) {
      const key = r.createdAt.toISOString().slice(0, 10);
      perDay.set(key, (perDay.get(key) ?? 0) + 1);
    }

    const rows = workshops
      .map((w) => {
        const kinds = byKind.filter((k) => k.workshopId === w.id);
        const routes = byRoute.filter((r) => r.workshopId === w.id);
        const sum = (rows: { _count: { _all: number } }[]) => rows.reduce((s, r) => s + r._count._all, 0);
        return {
          workshopId: w.id,
          name: w.name,
          total: sum(kinds),
          reports: sum(kinds.filter((k) => k.kind === "REPORT")),
          quotes: sum(kinds.filter((k) => k.kind === "QUOTE")),
          statuses: sum(kinds.filter((k) => k.kind === "STATUS")),
          shared: sum(routes.filter((r) => r.route === "SHARED")),
          ownNumber: sum(routes.filter((r) => r.route === "PROFILE")),
          sandbox: sum(routes.filter((r) => r.sandbox)),
        };
      })
      .sort((a, b) => b.total - a.total);

    return { rows, daily: [...perDay].map(([date, count]) => ({ date, count })) };
  }),

  /** Qué autos se mueven mejor en toda la plataforma (base para rankings futuros). */
  topVehicles: platformAdminProcedure.query(async ({ ctx }) => {
    const delivered = await ctx.db.vehicle.findMany({
      where: { workshopId: { not: null }, status: "DELIVERED" },
      select: {
        make: true,
        model: true,
        laborCost: true,
        chargedTotal: true,
        customerRating: true,
        parts: { select: { unitCost: true, unitPrice: true, quantity: true } },
      },
    });

    const groups = new Map<string, { make: string; model: string; revenue: number; profit: number; ratings: number[]; count: number }>();
    for (const v of delivered) {
      const key = `${v.make.trim().toLowerCase()}|${v.model.trim().toLowerCase()}`;
      const result = profit(v.parts, v.laborCost, v.chargedTotal);
      const group = groups.get(key) ?? { make: v.make.trim(), model: v.model.trim(), revenue: 0, profit: 0, ratings: [], count: 0 };
      group.count += 1;
      group.revenue += result.revenue;
      group.profit += result.profit;
      if (v.customerRating != null) group.ratings.push(v.customerRating);
      groups.set(key, group);
    }

    return [...groups.values()]
      .map((g) => ({
        make: g.make,
        model: g.model,
        count: g.count,
        averageTicket: g.revenue / g.count,
        averageProfit: g.profit / g.count,
        averageRating: g.ratings.length ? g.ratings.reduce((s, r) => s + r, 0) / g.ratings.length : null,
      }))
      .sort((a, b) => b.count - a.count || b.averageProfit - a.averageProfit)
      .slice(0, 20);
  }),

  /**
   * Crea en sent.dm el Sender Profile del taller y lo deja vinculado (WhatsApp «En proceso»).
   * Después falta conectar su WABA/número (ver docs/PLAN_WHATSAPP_MULTITALLER.md, Fase 2).
   */
  createSentProfile: platformAdminProcedure
    .input(
      z.object({
        workshopId: z.string(),
        billing: z.enum(["ORGANIZATION", "WORKSHOP"]).default("ORGANIZATION"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const workshop = await ctx.db.workshop.findUnique({
        where: { id: input.workshopId },
        select: { id: true, name: true, sentProfileId: true },
      });
      if (!workshop) throw new TRPCError({ code: "NOT_FOUND", message: "Taller no encontrado" });
      if (workshop.sentProfileId) {
        throw new TRPCError({ code: "CONFLICT", message: "Este taller ya tiene un perfil de sent.dm" });
      }

      let created: { profileId: string; whatsappStatus: string | null };
      try {
        created = await createSenderProfile({ workshopId: workshop.id, name: workshop.name, billing: input.billing });
      } catch (error) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: error instanceof Error ? error.message : "No se pudo crear el perfil en sent.dm",
        });
      }

      // Sin número conectado el canal de WhatsApp no puede enviar: se deja como «En proceso», no «Activo».
      await ctx.db.workshop.update({
        where: { id: workshop.id },
        data: { sentProfileId: created.profileId, whatsappStatus: "PENDING" },
      });
      return { profileId: created.profileId };
    }),

  /** Registra a mano el perfil de sent.dm de un taller (onboarding asistido de su WhatsApp). */
  setWhatsapp: platformAdminProcedure
    .input(
      z.object({
        workshopId: z.string(),
        sentProfileId: z.string().trim().uuid("El ID del perfil de sent.dm debe ser un UUID").nullable(),
        whatsappStatus: z.enum(["NONE", "PENDING", "ACTIVE"]),
        whatsappPhone: z.string().trim().max(30).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.whatsappStatus === "ACTIVE" && !input.sentProfileId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Para activar WhatsApp indica el ID del perfil de sent.dm" });
      }
      const { workshopId, ...data } = input;
      const updated = await ctx.db.workshop.updateMany({
        where: { id: workshopId },
        data: { ...data, whatsappPhone: data.whatsappPhone || null },
      });
      if (!updated.count) throw new TRPCError({ code: "NOT_FOUND", message: "Taller no encontrado" });
      return { ok: true };
    }),
});
