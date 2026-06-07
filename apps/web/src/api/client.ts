import type { ApiError, Order, Product, Reservation } from "../types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
const USER_ID_KEY = "limited-drop-user-id";

function getUserId() {
  const existing = window.localStorage.getItem(USER_ID_KEY);
  if (existing) return existing;

  const created =
    globalThis.crypto?.randomUUID?.() ??
    `user-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  window.localStorage.setItem(USER_ID_KEY, created);
  return created;
}

async function requestJson<T extends object>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      "x-user-id": getUserId(),
      ...options.headers
    }
  });

  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? ((await response.json()) as T | ApiError)
    : ({ error: { code: "HTTP_ERROR", message: await response.text() } } as ApiError);

  if (!response.ok) {
    const message =
      "error" in body && body.error.message
        ? body.error.message
        : "The request failed. Try again.";
    throw new Error(message);
  }

  return body as T;
}

export async function getProducts() {
  const body = await requestJson<{ data: Product[] }>(
    "/products?page=1&pageSize=1&sortBy=createdAt&sortOrder=desc"
  );
  return body.data;
}

export async function getProduct(id: string) {
  const body = await requestJson<{ data: Product }>(`/products/${id}`);
  return body.data;
}

export async function reserveProduct(productId: string, quantity = 1) {
  const body = await requestJson<{ data: Reservation }>("/reserve", {
    method: "POST",
    body: JSON.stringify({ productId, quantity })
  });
  return body.data;
}

export async function checkoutReservation(reservationId: string) {
  const body = await requestJson<{ data: Order }>("/checkout", {
    method: "POST",
    body: JSON.stringify({ reservationId })
  });
  return body.data;
}
