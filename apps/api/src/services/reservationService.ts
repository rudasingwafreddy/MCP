import type { Prisma, PrismaClient } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import { metrics } from "../metrics.js";

export const ReservationStatus = {
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED"
} as const;

export const InventoryEventType = {
  RESERVE: "RESERVE",
  CHECKOUT: "CHECKOUT",
  EXPIRE: "EXPIRE",
  RESTOCK: "RESTOCK"
} as const;

type TransactionClient = Prisma.TransactionClient | PrismaClient;

type ReserveInput = {
  productId: string;
  userId: string;
  quantity: number;
};

type CheckoutInput = {
  reservationId: string;
  userId: string;
};

export async function reserveProduct(input: ReserveInput) {
  metrics.reservationsAttempted += 1;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.RESERVATION_TTL_MS);

  try {
    const reservation = await prisma.$transaction(async (tx) => {
      await ensureUser(tx, input.userId);

      const product = await tx.product.findUnique({
        where: { id: input.productId }
      });

      if (!product) {
        throw new AppError(404, "Product not found", "PRODUCT_NOT_FOUND");
      }

      const duplicatePending = await tx.reservation.findFirst({
        where: {
          productId: input.productId,
          userId: input.userId,
          status: ReservationStatus.PENDING,
          expiresAt: { gt: now }
        }
      });

      if (duplicatePending) {
        throw new AppError(
          409,
          "You already have an active reservation for this product",
          "DUPLICATE_RESERVATION"
        );
      }

      const stockUpdate = await tx.product.updateMany({
        where: {
          id: input.productId,
          stock: { gte: input.quantity }
        },
        data: {
          stock: { decrement: input.quantity }
        }
      });

      if (stockUpdate.count === 0) {
        throw new AppError(
          409,
          "Not enough stock available",
          "INSUFFICIENT_STOCK"
        );
      }

      const created = await tx.reservation.create({
        data: {
          productId: input.productId,
          userId: input.userId,
          quantity: input.quantity,
          expiresAt
        }
      });

      const updatedProduct = await tx.product.findUniqueOrThrow({
        where: { id: input.productId }
      });

      await tx.inventoryLog.create({
        data: {
          productId: input.productId,
          reservationId: created.id,
          eventType: InventoryEventType.RESERVE,
          delta: -input.quantity,
          stockAfter: updatedProduct.stock,
          message: `Reserved ${input.quantity} unit(s)`
        }
      });

      return created;
    });

    metrics.reservationsSucceeded += 1;
    return reservation;
  } catch (error) {
    metrics.reservationsRejected += 1;
    throw error;
  }
}

export async function checkoutReservation(input: CheckoutInput) {
  const now = new Date();

  const order = await prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.findUnique({
      where: { id: input.reservationId },
      include: { product: true }
    });

    if (!reservation) {
      throw new AppError(404, "Reservation not found", "RESERVATION_NOT_FOUND");
    }

    if (reservation.userId !== input.userId) {
      throw new AppError(403, "Reservation belongs to another user", "FORBIDDEN");
    }

    if (
      reservation.status === ReservationStatus.PENDING &&
      reservation.expiresAt <= now
    ) {
        await expireSingleReservation(tx, reservation.id);
      throw new AppError(410, "Reservation has expired", "RESERVATION_EXPIRED");
    }

    if (reservation.status !== ReservationStatus.PENDING) {
      throw new AppError(
        409,
        `Reservation is ${reservation.status.toLowerCase()}`,
        "RESERVATION_NOT_PENDING"
      );
    }

    const createdOrder = await tx.order.create({
      data: {
        productId: reservation.productId,
        userId: reservation.userId,
        reservationId: reservation.id,
        quantity: reservation.quantity,
        totalCents: reservation.quantity * reservation.product.priceCents
      }
    });

    await tx.reservation.update({
      where: { id: reservation.id },
      data: {
        status: ReservationStatus.COMPLETED,
        completedAt: now
      }
    });

    await tx.inventoryLog.create({
      data: {
        productId: reservation.productId,
        reservationId: reservation.id,
        eventType: InventoryEventType.CHECKOUT,
        delta: 0,
        stockAfter: reservation.product.stock,
        message: `Checked out ${reservation.quantity} reserved unit(s)`
      }
    });

    return createdOrder;
  });

  metrics.checkoutsSucceeded += 1;
  return order;
}

export async function expireReservations(limit = 100) {
  const now = new Date();
  const expired = await prisma.$transaction(async (tx) => {
    const reservations = await tx.reservation.findMany({
      where: {
        status: ReservationStatus.PENDING,
        expiresAt: { lte: now }
      },
      orderBy: { expiresAt: "asc" },
      take: limit
    });

    let count = 0;

    for (const reservation of reservations) {
      const didExpire = await expireSingleReservation(tx, reservation.id);
      if (didExpire) count += 1;
    }

    return count;
  });

  metrics.reservationsExpired += expired;
  return expired;
}

async function expireSingleReservation(tx: TransactionClient, reservationId: string) {
  const reservation = await tx.reservation.findUnique({
    where: { id: reservationId }
  });

  if (!reservation || reservation.status !== ReservationStatus.PENDING) {
    return false;
  }

  const updated = await tx.reservation.updateMany({
    where: {
      id: reservation.id,
      status: ReservationStatus.PENDING
    },
    data: {
      status: ReservationStatus.EXPIRED
    }
  });

  if (updated.count === 0) {
    return false;
  }

  const product = await tx.product.update({
    where: { id: reservation.productId },
    data: {
      stock: { increment: reservation.quantity }
    }
  });

  await tx.inventoryLog.create({
    data: {
      productId: reservation.productId,
      reservationId: reservation.id,
      eventType: InventoryEventType.EXPIRE,
      delta: reservation.quantity,
      stockAfter: product.stock,
      message: `Expired reservation and restored ${reservation.quantity} unit(s)`
    }
  });

  return true;
}

async function ensureUser(tx: TransactionClient, userId: string) {
  await tx.user.upsert({
    where: { id: userId },
    create: { id: userId },
    update: {}
  });
}
