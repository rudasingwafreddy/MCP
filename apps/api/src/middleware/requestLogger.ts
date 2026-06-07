import type { NextFunction, Request, Response } from "express";
import { metrics } from "../metrics.js";

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const startedAt = Date.now();
  metrics.requests += 1;

  res.on("finish", () => {
    console.log(
      JSON.stringify({
        level: "info",
        event: "request",
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt
      })
    );
  });

  next();
}
