import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";

type JwtPayload = {
  sub?: string;
  email?: string;
  name?: string;
};

declare global {
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

export function resolveUser(req: Request, _res: Response, next: NextFunction) {
  const auth = req.header("authorization");

  if (auth?.startsWith("Bearer ") && config.JWT_SECRET) {
    const token = auth.slice("Bearer ".length);
    const payload = jwt.verify(token, config.JWT_SECRET) as JwtPayload;
    req.userId = payload.sub || "demo-user";
    return next();
  }

  req.userId = req.header("x-user-id") || "demo-user";
  return next();
}
