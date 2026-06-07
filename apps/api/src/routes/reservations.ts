import { Router } from "express";
import { prisma } from "../db.js";
import { validateBody } from "../middleware/validate.js";
import { checkoutSchema, reserveSchema } from "../schemas.js";
import {
  checkoutReservation,
  expireReservations,
  reserveProduct
} from "../services/reservationService.js";

export const reservationsRouter = Router();

reservationsRouter.post(
  "/reserve",
  validateBody(reserveSchema),
  async (req, res, next) => {
    try {
      const reservation = await reserveProduct({
        ...req.body,
        userId: req.userId
      });

      return res.status(201).json({ data: reservation });
    } catch (error) {
      return next(error);
    }
  }
);

reservationsRouter.post(
  "/checkout",
  validateBody(checkoutSchema),
  async (req, res, next) => {
    try {
      const order = await checkoutReservation({
        reservationId: req.body.reservationId,
        userId: req.userId
      });

      return res.status(201).json({ data: order });
    } catch (error) {
      return next(error);
    }
  }
);

reservationsRouter.post("/expire", async (_req, res, next) => {
  try {
    const expiredCount = await expireReservations();
    return res.json({ data: { expiredCount } });
  } catch (error) {
    return next(error);
  }
});

reservationsRouter.get("/reservations/:id", async (req, res, next) => {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: req.params.id },
      include: { order: true }
    });

    if (!reservation) {
      return res.status(404).json({
        error: {
          code: "RESERVATION_NOT_FOUND",
          message: "Reservation not found"
        }
      });
    }

    return res.json({ data: reservation });
  } catch (error) {
    return next(error);
  }
});
