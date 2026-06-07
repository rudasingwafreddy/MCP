import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  RESERVATION_TTL_MS: z.coerce.number().int().positive().default(300_000),
  EXPIRY_SWEEP_INTERVAL_MS: z.coerce.number().int().positive().default(30_000),
  JWT_SECRET: z.string().optional().default("")
});

export const config = envSchema.parse(process.env);
