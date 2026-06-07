import { Router } from "express";
import { prisma } from "../db.js";
import { listProductsQuerySchema } from "../schemas.js";

export const productsRouter = Router();

productsRouter.get("/", async (req, res, next) => {
  try {
    const query = listProductsQuerySchema.parse(req.query);
    const where = query.search
      ? {
          OR: [
            { name: { contains: query.search } },
            { description: { contains: query.search } }
          ]
        }
      : {};

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      }),
      prisma.product.count({ where })
    ]);

    res.json({
      data: items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize)
      }
    });
  } catch (error) {
    next(error);
  }
});

productsRouter.get("/:id", async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id }
    });

    if (!product) {
      return res.status(404).json({
        error: { code: "PRODUCT_NOT_FOUND", message: "Product not found" }
      });
    }

    return res.json({ data: product });
  } catch (error) {
    return next(error);
  }
});
