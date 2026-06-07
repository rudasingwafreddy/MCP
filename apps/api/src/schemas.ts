import { z } from "zod";

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(10),
  search: z.string().trim().optional(),
  sortBy: z.enum(["createdAt", "name", "stock", "priceCents"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc")
});

export const reserveSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(10).default(1)
});

export const checkoutSchema = z.object({
  reservationId: z.string().min(1)
});
