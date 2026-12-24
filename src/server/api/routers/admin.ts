import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { TRPCError } from "@trpc/server";
import { Prisma } from "@prisma/client";
import crypto from "crypto";
import { del } from "@vercel/blob";

import { createTRPCRouter, workshopProcedure } from "~/server/api/trpc";
import { env } from "~/env";
import { db } from "~/server/db";
import { makeReportSnapshot } from "~/server/vehicle-report";
import { normalizeMexicanPhone, sendVehicleMessage } from "~/server/sent";
import { logMessageAttempt, logMessageResult } from "~/server/message-log";
import { estimatedTotal, partsCost, profit } from "~/lib/vehicle-finance";

const vehicleStatus = z.enum([
  "RECEIVED",
  "DIAGNOSING",
  "WAITING_PARTS",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
]);

/** Estados válidos para mover/crear un auto manualmente: la entrega pasa por `deliverVehicle`. */
const activeStatus = z.enum(["RECEIVED", "DIAGNOSING", "WAITING_PARTS", "IN_PROGRESS", "READY"]);

const partStatus = z.enum(["ORDERED", "RECEIVED"]);

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

type TenantCtx = { db: typeof db; workshopId: string };

/** Verifica que el auto pertenezca al taller de la sesión. Toda mutación sobre hijos pasa por aquí. */
async function ownedVehicle(ctx: TenantCtx, id: string) {
  const vehicle = await ctx.db.vehicle.findFirst({
    where: { id, workshopId: ctx.workshopId },
    select: { id: true, status: true },
  });
  if (!vehicle) throw new TRPCError({ code: "NOT_FOUND", message: "Auto no encontrado" });
  return vehicle;
}

async function ownedInventoryItem(ctx: TenantCtx, id: string) {
  const item = await ctx.db.inventoryItem.findFirst({ where: { id, workshopId: ctx.workshopId } });
  if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Refacción no encontrada" });
  return item;
}

function duplicateSkuGuard(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new TRPCError({ code: "CONFLICT", message: "Ya existe una refacción con ese SKU" });
  }
  throw error;
}

export const adminRouter = createTRPCRouter({
  // ----------------------------------------------------------
  // Kanban: autos activos (todo lo que no está entregado)
  // ----------------------------------------------------------
  board: workshopProcedure
    .input(z.object({ search: z.string().trim().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const search = input?.search;
      const vehicles = await ctx.db.vehicle.findMany({
        where: {
          workshopId: ctx.workshopId,
          status: { not: "DELIVERED" },
          ...(search
            ? {
                OR: [
                  { make: { contains: search, mode: "insensitive" } },
                  { model: { contains: search, mode: "insensitive" } },
                  { plate: { contains: search, mode: "insensitive" } },
                  { ownerName: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        orderBy: { updatedAt: "desc" },
        include: {
          parts: { select: { unitCost: true, unitPrice: true, quantity: true, status: true, expectedAt: true } },
          tasks: { select: { done: true } },
          _count: { select: { notes: true, images: true } },
        },
      });

      return vehicles.map(({ parts, tasks, ...v }) => {
        const pending = parts.filter((p) => p.status === "ORDERED");
        const nextArrival = pending
          .map((p) => p.expectedAt)
          .filter((d): d is Date => d != null)
          .sort((a, b) => a.getTime() - b.getTime())[0];
        return {
          ...v,
          invested: partsCost(parts),
          estimated: estimatedTotal(parts, v.laborCost),
          partsCount: parts.length,
          pendingParts: pending.length,
          nextArrival: nextArrival ?? null,
          tasksTotal: tasks.length,
          tasksDone: tasks.filter((t) => t.done).length,
        };
      });
    }),

  /** Resumen de actividad y dinero del taller (autos activos + entregados). */
  stats: workshopProcedure.query(async ({ ctx }) => {
    const [active, delivered] = await Promise.all([
      ctx.db.vehicle.findMany({
        where: { workshopId: ctx.workshopId, status: { not: "DELIVERED" } },
        select: { status: true, parts: { select: { unitCost: true, unitPrice: true, quantity: true, status: true } } },
      }),
      ctx.db.vehicle.findMany({
        where: { workshopId: ctx.workshopId, status: "DELIVERED" },
        select: {
          laborCost: true,
          chargedTotal: true,
          customerRating: true,
          parts: { select: { unitCost: true, unitPrice: true, quantity: true } },
        },
      }),
    ]);

    const results = delivered.map((v) => profit(v.parts, v.laborCost, v.chargedTotal));
    const ratings = delivered.map((v) => v.customerRating).filter((r): r is number => r != null);

    return {
      activeVehicles: active.length,
      readyVehicles: active.filter((v) => v.status === "READY").length,
      pendingParts: active.reduce((s, v) => s + v.parts.filter((p) => p.status === "ORDERED").length, 0),
      investedActive: active.reduce((s, v) => s + partsCost(v.parts), 0),
      deliveredVehicles: delivered.length,
      revenue: results.reduce((s, r) => s + r.revenue, 0),
      profit: results.reduce((s, r) => s + r.profit, 0),
      averageRating: ratings.length ? ratings.reduce((s, r) => s + r, 0) / ratings.length : null,
    };
  }),

  // ----------------------------------------------------------
  // Histórico de autos entregados
  // ----------------------------------------------------------
  history: workshopProcedure
    .input(z.object({ search: z.string().trim().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const search = input?.search;
      const vehicles = await ctx.db.vehicle.findMany({
        where: {
          workshopId: ctx.workshopId,
          status: "DELIVERED",
          ...(search
            ? {
                OR: [
                  { make: { contains: search, mode: "insensitive" } },
                  { model: { contains: search, mode: "insensitive" } },
                  { plate: { contains: search, mode: "insensitive" } },
                  { ownerName: { contains: search, mode: "insensitive" } },
                  { workPerformed: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        orderBy: [{ deliveredAt: "desc" }, { updatedAt: "desc" }],
        include: {
          parts: { select: { unitCost: true, unitPrice: true, quantity: true } },
          _count: { select: { parts: true, notes: true, images: true, tasks: true } },
        },
      });

      return vehicles.map(({ parts, ...v }) => ({
        ...v,
        ...profit(parts, v.laborCost, v.chargedTotal),
      }));
    }),

  // ----------------------------------------------------------
  // Vehículos
  // ----------------------------------------------------------
  getVehicle: workshopProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.vehicle.findFirst({
        where: { id: input.id, workshopId: ctx.workshopId },
        include: {
          parts: { orderBy: { purchasedAt: "desc" } },
          notes: { orderBy: { createdAt: "desc" } },
          images: { orderBy: { createdAt: "desc" } },
          tasks: { orderBy: { createdAt: "asc" } },
          notifications: {
            orderBy: { createdAt: "desc" },
            take: 20,
            select: { id: true, kind: true, recipient: true, status: true, error: true, createdAt: true },
          },
        },
      });
    }),

  createVehicle: workshopProcedure
    .input(
      z.object({
        make: z.string().min(1, "La marca es obligatoria"),
        model: z.string().min(1, "El modelo es obligatorio"),
        year: z.number().int().optional(),
        engine: z.string().optional(),
        plate: z.string().optional(),
        vin: z.string().optional(),
        color: z.string().optional(),
        ownerName: z.string().optional(),
        ownerPhone: z.string().optional(),
        arrivalDate: z.date().optional(),
        promisedDate: z.date().optional(),
        mileage: z.number().int().optional(),
        fuelLevel: z.number().int().min(0).max(100).optional(),
        status: activeStatus.optional(),
        workRequested: z.string().optional(),
        diagnosis: z.string().optional(),
        laborCost: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.vehicle.create({ data: { ...input, workshopId: ctx.workshopId } });
    }),

  updateVehicle: workshopProcedure
    .input(
      z.object({
        id: z.string(),
        make: z.string().min(1).optional(),
        model: z.string().min(1).optional(),
        year: z.number().int().nullable().optional(),
        engine: z.string().nullable().optional(),
        plate: z.string().nullable().optional(),
        vin: z.string().nullable().optional(),
        color: z.string().nullable().optional(),
        ownerName: z.string().nullable().optional(),
        ownerPhone: z.string().nullable().optional(),
        arrivalDate: z.date().optional(),
        promisedDate: z.date().nullable().optional(),
        mileage: z.number().int().nullable().optional(),
        fuelLevel: z.number().int().min(0).max(100).nullable().optional(),
        status: vehicleStatus.optional(),
        workRequested: z.string().nullable().optional(),
        diagnosis: z.string().nullable().optional(),
        laborCost: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, status, ...data } = input;
      const current = await ownedVehicle(ctx, id);
      if (status === "DELIVERED" && current.status !== "DELIVERED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Usa «Entregar auto» para registrar la entrega" });
      }
      return ctx.db.vehicle.update({
        where: { id },
        data: {
          ...data,
          ...(status ? { status } : {}),
          ...(status && status !== "DELIVERED" && current.status === "DELIVERED" ? { deliveredAt: null } : {}),
        },
      });
    }),

  updateStatus: workshopProcedure
    .input(z.object({ id: z.string(), status: activeStatus }))
    .mutation(async ({ ctx, input }) => {
      const current = await ownedVehicle(ctx, input.id);
      return ctx.db.vehicle.update({
        where: { id: input.id },
        data: { status: input.status, ...(current.status === "DELIVERED" ? { deliveredAt: null } : {}) },
      });
    }),

  /** Cierra el trabajo: lo pasa al histórico con lo cobrado, lo reparado y la opinión del cliente. */
  deliverVehicle: workshopProcedure
    .input(
      z.object({
        id: z.string(),
        chargedTotal: z.number().finite().min(0, "Indica el total cobrado"),
        workPerformed: z.string().trim().max(5000).optional(),
        customerRating: z.number().int().min(1).max(5).nullable().optional(),
        customerFeedback: z.string().trim().max(3000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      await ownedVehicle(ctx, id);
      return ctx.db.vehicle.update({
        where: { id },
        data: {
          status: "DELIVERED",
          deliveredAt: new Date(),
          chargedTotal: data.chargedTotal,
          workPerformed: data.workPerformed || null,
          customerRating: data.customerRating ?? null,
          customerFeedback: data.customerFeedback || null,
        },
      });
    }),

  /** Edita el cierre de un auto ya entregado (cobro, resumen u opinión). */
  updateDelivery: workshopProcedure
    .input(
      z.object({
        id: z.string(),
        chargedTotal: z.number().finite().min(0),
        workPerformed: z.string().trim().max(5000).nullable().optional(),
        customerRating: z.number().int().min(1).max(5).nullable().optional(),
        customerFeedback: z.string().trim().max(3000).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const current = await ownedVehicle(ctx, id);
      if (current.status !== "DELIVERED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "El auto aún no está entregado" });
      }
      return ctx.db.vehicle.update({
        where: { id },
        data: {
          chargedTotal: data.chargedTotal,
          workPerformed: data.workPerformed || null,
          customerRating: data.customerRating ?? null,
          customerFeedback: data.customerFeedback || null,
        },
      });
    }),

  /** Saca un auto del histórico y lo regresa al tablero como «Listo para entrega». */
  reopenVehicle: workshopProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ownedVehicle(ctx, input.id);
      return ctx.db.vehicle.update({
        where: { id: input.id },
        data: { status: "READY", deliveredAt: null },
      });
    }),

  deleteVehicle: workshopProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ownedVehicle(ctx, input.id);
      return ctx.db.vehicle.delete({ where: { id: input.id } });
    }),

  // ----------------------------------------------------------
  // Actividades (checklist del trabajo)
  // ----------------------------------------------------------
  addTask: workshopProcedure
    .input(z.object({ vehicleId: z.string(), title: z.string().trim().min(1, "Escribe la actividad").max(200) }))
    .mutation(async ({ ctx, input }) => {
      await ownedVehicle(ctx, input.vehicleId);
      return ctx.db.workTask.create({ data: input });
    }),

  toggleTask: workshopProcedure
    .input(z.object({ id: z.string(), done: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.workTask.findFirst({
        where: { id: input.id, vehicle: { workshopId: ctx.workshopId } },
        select: { id: true },
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.workTask.update({
        where: { id: input.id },
        data: { done: input.done, doneAt: input.done ? new Date() : null },
      });
    }),

  deleteTask: workshopProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db.workTask.deleteMany({
        where: { id: input.id, vehicle: { workshopId: ctx.workshopId } },
      });
      if (!result.count) throw new TRPCError({ code: "NOT_FOUND" });
      return { id: input.id };
    }),

  // ----------------------------------------------------------
  // Piezas / refacciones
  // ----------------------------------------------------------
  addPart: workshopProcedure
    .input(
      z.object({
        vehicleId: z.string(),
        name: z.string().min(1, "Nombre de la pieza requerido"),
        partNumber: z.string().optional(),
        supplier: z.string().optional(),
        quantity: z.number().int().min(1).default(1),
        unitCost: z.number().min(0).default(0),
        unitPrice: z.number().min(0).optional(),
        purchasedAt: z.date().optional(),
        status: partStatus.default("RECEIVED"),
        expectedAt: z.date().optional(),
        inventoryItemId: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ownedVehicle(ctx, input.vehicleId);
      if (!input.inventoryItemId) {
        const { inventoryItemId: _unused, ...data } = input;
        return ctx.db.part.create({ data });
      }
      const inventoryItemId = input.inventoryItemId;
      await ownedInventoryItem(ctx, inventoryItemId);
      return ctx.db.$transaction(async (tx) => {
        const item = await tx.inventoryItem.findFirstOrThrow({ where: { id: inventoryItemId, workshopId: ctx.workshopId } });
        const updated = await tx.inventoryItem.updateMany({
          where: { id: item.id, stock: { gte: input.quantity } },
          data: { stock: { decrement: input.quantity } },
        });
        if (!updated.count) throw new TRPCError({ code: "BAD_REQUEST", message: "Existencia insuficiente" });
        const part = await tx.part.create({
          data: {
            vehicleId: input.vehicleId,
            inventoryItemId: item.id,
            name: item.name,
            partNumber: item.sku,
            supplier: item.supplier,
            quantity: input.quantity,
            unitCost: item.unitCost,
            purchasedAt: input.purchasedAt,
            unitPrice: item.unitPrice,
            status: "RECEIVED",
          },
        });
        await tx.inventoryMovement.create({
          data: {
            itemId: item.id,
            vehicleId: input.vehicleId,
            quantity: -input.quantity,
            reason: "Consumo en orden de trabajo",
          },
        });
        return part;
      });
    }),

  updatePart: workshopProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        partNumber: z.string().nullable().optional(),
        supplier: z.string().nullable().optional(),
        quantity: z.number().int().min(1).optional(),
        unitCost: z.number().min(0).optional(),
        unitPrice: z.number().min(0).nullable().optional(),
        purchasedAt: z.date().optional(),
        status: partStatus.optional(),
        expectedAt: z.date().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const part = await ctx.db.part.findFirst({
        where: { id, vehicle: { workshopId: ctx.workshopId } },
        select: { inventoryItemId: true, quantity: true },
      });
      if (!part) throw new TRPCError({ code: "NOT_FOUND" });
      if (data.quantity !== undefined && part.inventoryItemId && part.quantity !== data.quantity) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elimina y vuelve a asignar la pieza de inventario para cambiar su cantidad",
        });
      }
      return ctx.db.part.update({ where: { id }, data });
    }),

  deletePart: workshopProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const owned = await ctx.db.part.findFirst({
        where: { id: input.id, vehicle: { workshopId: ctx.workshopId } },
        select: { id: true },
      });
      if (!owned) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.$transaction(async (tx) => {
        const part = await tx.part.delete({ where: { id: input.id } });
        if (part.inventoryItemId) {
          await tx.inventoryItem.update({
            where: { id: part.inventoryItemId },
            data: { stock: { increment: part.quantity } },
          });
          await tx.inventoryMovement.create({
            data: {
              itemId: part.inventoryItemId,
              vehicleId: part.vehicleId,
              quantity: part.quantity,
              reason: "Devolución por eliminación de pieza",
            },
          });
        }
        return part;
      });
    }),

  // ----------------------------------------------------------
  // Notas de proceso
  // ----------------------------------------------------------
  addNote: workshopProcedure
    .input(
      z.object({
        vehicleId: z.string(),
        content: z.string().min(1, "La nota no puede estar vacía"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ownedVehicle(ctx, input.vehicleId);
      return ctx.db.workNote.create({ data: input });
    }),

  deleteNote: workshopProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db.workNote.deleteMany({
        where: { id: input.id, vehicle: { workshopId: ctx.workshopId } },
      });
      if (!result.count) throw new TRPCError({ code: "NOT_FOUND" });
      return { id: input.id };
    }),

  // ----------------------------------------------------------
  // Imágenes del vehículo (la URL ya viene del bucket de Vercel Blob)
  // ----------------------------------------------------------
  addImage: workshopProcedure
    .input(
      z.object({
        vehicleId: z.string(),
        url: z.string().url(),
        caption: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ownedVehicle(ctx, input.vehicleId);
      const url = new URL(input.url);
      if (
        url.protocol !== "https:" ||
        !url.hostname.endsWith(".public.blob.vercel-storage.com") ||
        !url.pathname.includes(`/taller/${ctx.workshopId}/${input.vehicleId}/`)
      ) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "URL de imagen inválida" });
      }
      return ctx.db.vehicleImage.create({ data: input });
    }),

  deleteImage: workshopProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const owned = await ctx.db.vehicleImage.findFirst({
        where: { id: input.id, vehicle: { workshopId: ctx.workshopId } },
        select: { id: true },
      });
      if (!owned) throw new TRPCError({ code: "NOT_FOUND" });
      const image = await ctx.db.vehicleImage.delete({ where: { id: input.id } });
      if (env.BLOB_READ_WRITE_TOKEN) {
        try {
          await del(image.url, { token: env.BLOB_READ_WRITE_TOKEN });
        } catch (error) {
          console.error("No se pudo borrar imagen de Blob", error);
        }
      }
      return image;
    }),

  // ----------------------------------------------------------
  // Inventario
  // ----------------------------------------------------------
  listInventory: workshopProcedure.query(({ ctx }) =>
    ctx.db.inventoryItem.findMany({
      where: { workshopId: ctx.workshopId },
      orderBy: { name: "asc" },
      include: { movements: { orderBy: { createdAt: "desc" }, take: 5 } },
    }),
  ),

  createInventoryItem: workshopProcedure
    .input(
      z.object({
        name: z.string().trim().min(1),
        sku: z.string().trim().optional(),
        supplier: z.string().trim().optional(),
        stock: z.number().int().min(0),
        minimumStock: z.number().int().min(0),
        unitCost: z.number().finite().min(0),
        unitPrice: z.number().finite().min(0).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      ctx.db
        .$transaction(async (tx) => {
          const item = await tx.inventoryItem.create({
            data: { ...input, sku: input.sku || null, workshopId: ctx.workshopId },
          });
          if (input.stock) {
            await tx.inventoryMovement.create({
              data: { itemId: item.id, quantity: input.stock, reason: "Existencia inicial" },
            });
          }
          return item;
        })
        .catch(duplicateSkuGuard),
    ),

  updateInventoryItem: workshopProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1),
        sku: z.string().trim().optional(),
        supplier: z.string().trim().optional(),
        minimumStock: z.number().int().min(0),
        unitCost: z.number().finite().min(0),
        unitPrice: z.number().finite().min(0).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      await ownedInventoryItem(ctx, id);
      return ctx.db.inventoryItem
        .update({ where: { id }, data: { ...data, sku: data.sku || null, supplier: data.supplier || null } })
        .catch(duplicateSkuGuard);
    }),

  adjustInventory: workshopProcedure
    .input(
      z.object({
        itemId: z.string(),
        quantity: z.number().int().refine((n) => n !== 0),
        reason: z.string().trim().min(3),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      ctx.db.$transaction(async (tx) => {
        const updated = await tx.inventoryItem.updateMany({
          where: {
            id: input.itemId,
            workshopId: ctx.workshopId,
            ...(input.quantity < 0 ? { stock: { gte: -input.quantity } } : {}),
          },
          data: { stock: { increment: input.quantity } },
        });
        if (!updated.count) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Refacción inexistente o existencia insuficiente" });
        }
        return tx.inventoryMovement.create({ data: input });
      }),
    ),

  // ----------------------------------------------------------
  // Documentos al cliente (WhatsApp vía sent.dm)
  // ----------------------------------------------------------
  sendCustomerDocument: workshopProcedure
    .input(
      z.object({
        vehicleId: z.string(),
        kind: z.enum(["REPORT", "QUOTE", "STATUS"]),
        consentConfirmed: z.literal(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!env.PUBLIC_APP_URL) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Configura PUBLIC_APP_URL" });
      const vehicle = await ctx.db.vehicle.findFirst({
        where: { id: input.vehicleId, workshopId: ctx.workshopId },
        include: { parts: true, notes: { orderBy: { createdAt: "desc" } }, images: true },
      });
      if (!vehicle) throw new TRPCError({ code: "NOT_FOUND" });
      if (!vehicle.ownerPhone) throw new TRPCError({ code: "BAD_REQUEST", message: "Registra el teléfono del cliente" });
      let phone: string;
      try {
        phone = normalizeMexicanPhone(vehicle.ownerPhone);
      } catch (error) {
        throw new TRPCError({ code: "BAD_REQUEST", message: (error as Error).message });
      }
      const record = await ctx.db.customerNotification.create({
        data: {
          vehicleId: vehicle.id,
          kind: input.kind,
          recipient: phone,
          documentToken: crypto.randomBytes(32).toString("hex"),
          consentConfirmedAt: new Date(),
          snapshot: makeReportSnapshot(vehicle, input.kind, ctx.workshopName),
        },
      });
      const documentUrl = `${env.PUBLIC_APP_URL.replace(/\/$/, "")}/api/reports/${record.id}?token=${record.documentToken}`;
      await logMessageAttempt({
        workshopId: ctx.workshopId,
        notificationId: record.id,
        kind: input.kind,
        route: ctx.sentProfileId ? "PROFILE" : "SHARED",
        sandbox: env.SENT_SANDBOX === "true",
      });
      try {
        const sent = await sendVehicleMessage({
          id: record.id,
          kind: input.kind,
          phone,
          name: vehicle.ownerName ?? "Cliente",
          vehicle: `${vehicle.make} ${vehicle.model}`,
          status: vehicle.status,
          documentUrl,
          profileId: ctx.sentProfileId,
        });
        await logMessageResult(record.id, {
          status: env.SENT_SANDBOX === "true" ? "SANDBOX" : "QUEUED",
          sentMessageId: sent.messageId,
        });
        return ctx.db.customerNotification.update({
          where: { id: record.id },
          data: {
            status: env.SENT_SANDBOX === "true" ? "SANDBOX" : "QUEUED",
            sentMessageId: sent.messageId,
            requestId: sent.requestId,
          },
        });
      } catch (error) {
        await logMessageResult(record.id, { status: "FAILED" });
        await ctx.db.customerNotification.update({
          where: { id: record.id },
          data: {
            status: "FAILED",
            error: error instanceof Error ? error.message.slice(0, 500) : "Error de envío",
          },
        });
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: error instanceof Error ? error.message : "No se pudo enviar",
        });
      }
    }),

  retryCustomerDocument: workshopProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const record = await ctx.db.customerNotification.findFirst({
        where: { id: input.id, vehicle: { workshopId: ctx.workshopId } },
      });
      if (!record || record.status !== "FAILED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Solo se puede reintentar un envío fallido" });
      }
      if (Date.now() - record.createdAt.getTime() > 23 * 60 * 60 * 1000) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "El reintento seguro caducó; revisa en sent.dm antes de crear otro envío",
        });
      }
      if (!env.PUBLIC_APP_URL) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Configura PUBLIC_APP_URL" });
      const snapshot = record.snapshot as ReturnType<typeof makeReportSnapshot>;
      if (record.kind !== "REPORT" && record.kind !== "QUOTE" && record.kind !== "STATUS") {
        throw new TRPCError({ code: "BAD_REQUEST" });
      }
      await logMessageAttempt({
        workshopId: ctx.workshopId,
        notificationId: record.id,
        kind: record.kind,
        route: ctx.sentProfileId ? "PROFILE" : "SHARED",
        sandbox: env.SENT_SANDBOX === "true",
      });
      try {
        const sent = await sendVehicleMessage({
          id: record.id,
          kind: record.kind,
          phone: record.recipient,
          name: snapshot.owner,
          vehicle: snapshot.vehicle,
          status: snapshot.status,
          documentUrl: `${env.PUBLIC_APP_URL.replace(/\/$/, "")}/api/reports/${record.id}?token=${record.documentToken}`,
          profileId: ctx.sentProfileId,
        });
        await logMessageResult(record.id, {
          status: env.SENT_SANDBOX === "true" ? "SANDBOX" : "QUEUED",
          sentMessageId: sent.messageId,
        });
        return ctx.db.customerNotification.update({
          where: { id: record.id },
          data: {
            status: env.SENT_SANDBOX === "true" ? "SANDBOX" : "QUEUED",
            error: null,
            sentMessageId: sent.messageId,
            requestId: sent.requestId,
          },
        });
      } catch (error) {
        await ctx.db.customerNotification.update({
          where: { id: record.id },
          data: { error: error instanceof Error ? error.message.slice(0, 500) : "Error de envío" },
        });
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: error instanceof Error ? error.message : "No se pudo reintentar",
        });
      }
    }),

  // ----------------------------------------------------------
  // Asistente Tocino (Gemini) — guía de procedimientos de taller
  // ----------------------------------------------------------
  askAssistant: workshopProcedure
    .input(
      z.object({
        question: z.string().min(1),
        vehicleId: z.string().optional(),
        history: z
          .array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string(),
            }),
          )
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        let vehicleContext = "";
        if (input.vehicleId) {
          const v = await ctx.db.vehicle.findFirst({
            where: { id: input.vehicleId, workshopId: ctx.workshopId },
            select: {
              make: true,
              model: true,
              year: true,
              engine: true,
              workRequested: true,
              diagnosis: true,
            },
          });
          if (v) {
            vehicleContext = `\n\n## VEHÍCULO EN EL QUE SE ESTÁ TRABAJANDO:\n- Marca: ${v.make}\n- Modelo: ${v.model}\n- Año: ${v.year ?? "no especificado"}\n- Motor: ${v.engine ?? "no especificado"}\n- Trabajo solicitado: ${v.workRequested ?? "no especificado"}\n- Diagnóstico: ${v.diagnosis ?? "no especificado"}\nUsa estos datos para dar medidas y procedimientos específicos a este vehículo.`;
          }
        }

        const systemPrompt = `Eres "Tocino", el asistente experto de taller del taller "${ctx.workshopName}". Hablas con el MECÁNICO (no con un cliente), así que sé técnico, directo y práctico. Hablas español mexicano de taller.

Tu objetivo: que el mecánico NO pierda tiempo dando vueltas por herramienta. Para cada procedimiento que te pidan responde con:

1. **Herramienta y dados exactos**: medidas de dados (mm y/o pulgadas), tipo de matraca/maneral, dados largos/cortos, torx/allen, puntas, extensiones, llaves específicas, herramienta especial si aplica.
2. **Pasos ordenados**: numerados, concretos, en el orden real de desarmado/armado.
3. **Pares de apriete (torque)**: en Nm y/o lb-ft cuando los sepas. Si no estás seguro de una cifra exacta, dilo y da un rango típico.
4. **Tips y precauciones**: fugas, marcas de tiempo/distribución, purgado, sensores a desconectar, refrigerante/aceite a drenar, etc.
5. **Lista rápida de herramienta a tomar** al final (checklist), para que agarre todo de un viaje.

Usa Markdown (títulos, listas, **negritas**). Si no tienes certeza de un dato específico del modelo, acláralo y recomienda verificar el manual de servicio. No inventes números de torque con falsa precisión.${vehicleContext}`;

        const model = genAI.getGenerativeModel({
          model: "gemini-2.0-flash-exp",
          generationConfig: { temperature: 0.6, maxOutputTokens: 2048 },
          systemInstruction: systemPrompt,
        });

        const history = (input.history ?? []).map((m) => ({
          role: m.role === "user" ? ("user" as const) : ("model" as const),
          parts: [{ text: m.content }],
        }));

        const chat = model.startChat({ history });
        const result = await chat.sendMessage(input.question);

        return { success: true, message: result.response.text() };
      } catch (error) {
        console.error("Error en asistente de taller:", error);
        const msg = error instanceof Error ? error.message : "";
        if (msg.includes("quota") || msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
          return {
            success: false,
            message: "🐷 Alcancé el límite de consultas por ahora. Intenta de nuevo en unos minutos.",
          };
        }
        return {
          success: false,
          message: "Tuve un problema técnico al consultar. Intenta de nuevo.",
        };
      }
    }),
});
