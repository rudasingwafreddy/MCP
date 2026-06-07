import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { metrics } from "./metrics.js";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code = "APP_ERROR"
  ) {
    super(message);
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, `Route ${req.method} ${req.path} not found`, "NOT_FOUND"));
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  metrics.errors += 1;

  if (error instanceof ZodError) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "validation_error",
        path: req.path,
        issues: error.issues
      })
    );

    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: error.flatten()
      }
    });
  }

  if (error instanceof AppError) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "app_error",
        path: req.path,
        statusCode: error.statusCode,
        code: error.code,
        message: error.message
      })
    );

    return res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message
      }
    });
  }

  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(
    JSON.stringify({
      level: "error",
      event: "unhandled_error",
      path: req.path,
      message
    })
  );

  return res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "Something went wrong"
    }
  });
}
