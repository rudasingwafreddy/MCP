export type Product = {
  id: string;
  name: string;
  description: string;
  imageUrl: string | null;
  priceCents: number;
  stock: number;
  initialStock: number;
  createdAt: string;
  updatedAt: string;
};

export type Reservation = {
  id: string;
  productId: string;
  userId: string;
  quantity: number;
  status: "PENDING" | "COMPLETED" | "EXPIRED" | "CANCELLED";
  expiresAt: string;
  completedAt: string | null;
};

export type Order = {
  id: string;
  productId: string;
  userId: string;
  reservationId: string;
  quantity: number;
  totalCents: number;
  createdAt: string;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
  };
};
