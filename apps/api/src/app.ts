import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import jwt from "jsonwebtoken";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { errorHandler, notFoundHandler } from "./errors.js";
import { resolveUser } from "./middleware/auth.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { metrics } from "./metrics.js";
import { productsRouter } from "./routes/products.js";
import { reservationsRouter } from "./routes/reservations.js";

export function createApp() {
  const app = express();
  const allowedOrigins = config.CORS_ORIGIN.split(",").map((origin) =>
    origin.trim()
  );

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        if (
          config.NODE_ENV !== "production" &&
          /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
        ) {
          return callback(null, true);
        }

        return callback(new Error("Not allowed by CORS"));
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: "32kb" }));
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please wait a moment and try again."
        }
      }
    })
  );
  app.use(requestLogger);
  app.use(resolveUser);

  app.get("/health", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "ok",
      uptimeSeconds: process.uptime(),
      database: "ok",
      timestamp: new Date().toISOString()
    });
  });

  app.get("/metrics", (_req, res) => {
    res.json(metrics);
  });

  app.post("/auth/demo-token", (req, res) => {
    if (!config.JWT_SECRET) {
      return res.status(501).json({
        error: {
          code: "JWT_DISABLED",
          message: "Set JWT_SECRET to enable demo token generation"
        }
      });
    }

    const userId =
      typeof req.body?.userId === "string" && req.body.userId.trim()
        ? req.body.userId.trim()
        : "demo-user";

    return res.json({
      data: {
        token: jwt.sign({ sub: userId }, config.JWT_SECRET, {
          expiresIn: "1h"
        })
      }
    });
  });

  app.use("/products", productsRouter);
  app.use(reservationsRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
