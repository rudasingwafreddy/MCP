import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.inventoryLog.deleteMany();
  await prisma.order.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.user.deleteMany();
  await prisma.product.deleteMany();

  const product = await prisma.product.create({
    data: {
      id: "drop-sneaker-001",
      name: "MPC Founders Drop Sneaker",
      description:
        "A limited release sneaker built for a high-concurrency reservation flow.",
      imageUrl:
        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80",
      priceCents: 12900,
      stock: 25,
      initialStock: 25
    }
  });

  await prisma.user.create({
    data: {
      id: "demo-user",
      email: "demo@example.com",
      name: "Demo User"
    }
  });

  await prisma.inventoryLog.create({
    data: {
      productId: product.id,
      eventType: "RESTOCK",
      delta: product.initialStock,
      stockAfter: product.stock,
      message: "Initial seed stock"
    }
  });
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
