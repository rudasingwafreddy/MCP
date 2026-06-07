import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";
import {
  ReservationStatus,
  expireReservations,
  reserveProduct
} from "../src/services/reservationService.js";

const app = createApp();

async function resetProduct(stock = 5) {
  await prisma.inventoryLog.deleteMany();
  await prisma.order.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.user.deleteMany();
  await prisma.product.deleteMany();

  await prisma.user.create({ data: { id: "demo-user" } });
  return prisma.product.create({
    data: {
      id: "test-product",
      name: "Test Drop",
      description: "Test product",
      priceCents: 5000,
      stock,
      initialStock: stock
    }
  });
}

beforeEach(async () => {
  await resetProduct();
});

describe("reservation flow", () => {
  it("reserves stock and prevents duplicate pending reservations", async () => {
    const first = await request(app)
      .post("/reserve")
      .set("x-user-id", "u1")
      .send({ productId: "test-product", quantity: 1 })
      .expect(201);

    expect(first.body.data.status).toBe(ReservationStatus.PENDING);

    const duplicate = await request(app)
      .post("/reserve")
      .set("x-user-id", "u1")
      .send({ productId: "test-product", quantity: 1 })
      .expect(409);

    expect(duplicate.body.error.code).toBe("DUPLICATE_RESERVATION");
  });

  it("never oversells under concurrent reservation attempts", async () => {
    await resetProduct(3);

    const attempts = Array.from({ length: 10 }, (_, index) =>
      reserveProduct({
        productId: "test-product",
        quantity: 1,
        userId: `user-${index}`
      }).then(
        () => ({ ok: true }),
        () => ({ ok: false })
      )
    );

    const results = await Promise.all(attempts);
    const successes = results.filter((result) => result.ok).length;
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: "test-product" }
    });

    expect(successes).toBeLessThanOrEqual(3);
    expect(product.stock).toBe(3 - successes);
    expect(product.stock).toBeGreaterThanOrEqual(0);
  }, 20_000);

  it("expires reservations and restores stock", async () => {
    const reservation = await reserveProduct({
      productId: "test-product",
      quantity: 2,
      userId: "u-expire"
    });

    await prisma.reservation.update({
      where: { id: reservation.id },
      data: { expiresAt: new Date(Date.now() - 1000) }
    });

    const expiredCount = await expireReservations();
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: "test-product" }
    });
    const updatedReservation = await prisma.reservation.findUniqueOrThrow({
      where: { id: reservation.id }
    });

    expect(expiredCount).toBe(1);
    expect(product.stock).toBe(5);
    expect(updatedReservation.status).toBe(ReservationStatus.EXPIRED);
  });

  it("checks out a valid reservation once", async () => {
    const reservation = await reserveProduct({
      productId: "test-product",
      quantity: 1,
      userId: "buyer"
    });

    await request(app)
      .post("/checkout")
      .set("x-user-id", "buyer")
      .send({ reservationId: reservation.id })
      .expect(201);

    const secondCheckout = await request(app)
      .post("/checkout")
      .set("x-user-id", "buyer")
      .send({ reservationId: reservation.id })
      .expect(409);

    expect(secondCheckout.body.error.code).toBe("RESERVATION_NOT_PENDING");
  });
});
