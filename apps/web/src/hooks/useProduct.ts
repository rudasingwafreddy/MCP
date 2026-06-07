import { useCallback, useEffect, useRef, useState } from "react";
import { getProduct, getProducts } from "../api/client";
import type { Product } from "../types";

export function useProduct() {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const productIdRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const nextProduct = productIdRef.current
        ? await getProduct(productIdRef.current)
        : (await getProducts())[0] ?? null;
      productIdRef.current = nextProduct?.id ?? null;
      setProduct(nextProduct);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network failure. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return { product, loading, error, refresh };
}
