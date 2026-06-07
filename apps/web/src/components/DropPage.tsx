import { AlertTriangle, CheckCircle2, Loader2, ShoppingBag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { checkoutReservation, reserveProduct } from "../api/client";
import { useCountdown } from "../hooks/useCountdown";
import { useProduct } from "../hooks/useProduct";
import type { Order, Reservation } from "../types";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

export function DropPage() {
  const { product, loading, error, refresh } = useProduct();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [action, setAction] = useState<"reserve" | "checkout" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const countdown = useCountdown(
    reservation?.status === "PENDING" ? reservation.expiresAt : null
  );

  const stockPercent = useMemo(() => {
    if (!product || product.initialStock === 0) return 0;
    return Math.round((product.stock / product.initialStock) * 100);
  }, [product]);

  useEffect(() => {
    if (countdown.expired && reservation?.status === "PENDING") {
      setReservation(null);
      setMessage("Your reservation expired. Stock was released back to the drop.");
      void refresh();
    }
  }, [countdown.expired, refresh, reservation?.status]);

  async function handleReserve() {
    if (!product || reservation || action) return;
    setAction("reserve");
    setMessage(null);

    try {
      const nextReservation = await reserveProduct(product.id, 1);
      setReservation(nextReservation);
      await refresh();
      setMessage("Reserved. Complete checkout before the countdown ends.");
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Reservation failed. Stock may have changed."
      );
      await refresh();
    } finally {
      setAction(null);
    }
  }

  async function handleCheckout() {
    if (!reservation || action) return;
    setAction("checkout");
    setMessage(null);

    try {
      const nextOrder = await checkoutReservation(reservation.id);
      setOrder(nextOrder);
      setReservation({ ...reservation, status: "COMPLETED" });
      setMessage("Checkout complete. Your order is confirmed.");
      await refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Checkout failed. Please retry."
      );
      await refresh();
    } finally {
      setAction(null);
    }
  }

  const soldOut = Boolean(product && product.stock <= 0);
  const hasReservation = reservation?.status === "PENDING" && !countdown.expired;
  const reserveDisabled = loading || soldOut || Boolean(reservation) || Boolean(action);

  if (loading && !product) {
    return (
      <main className="page-shell loading-shell">
        <Loader2 className="spin" aria-hidden="true" />
      </main>
    );
  }

  return (
    <main className="page-shell">
      <section className="drop-layout">
        <div className="product-media">
          {product?.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} />
          ) : (
            <div className="image-fallback">DROP</div>
          )}
        </div>

        <div className="drop-panel">
          <div className="drop-kicker">Limited Stock Product Drop</div>
          <h1>{product?.name ?? "No active drop"}</h1>
          <p className="description">
            {product?.description ??
              "Seed the database to publish the next limited release."}
          </p>

          {product && (
            <>
              <div className="price-row">
                <span>{money.format(product.priceCents / 100)}</span>
                <span className={soldOut ? "stock sold-out" : "stock"}>
                  {soldOut ? "Sold out" : `${product.stock} remaining`}
                </span>
              </div>

              <div className="stock-meter" aria-label="Remaining stock">
                <div style={{ width: `${stockPercent}%` }} />
              </div>
            </>
          )}

          <div className="action-grid">
            <button
              className="primary-button"
              type="button"
              disabled={reserveDisabled}
              onClick={handleReserve}
            >
              {action === "reserve" ? (
                <Loader2 className="spin" aria-hidden="true" />
              ) : (
                <ShoppingBag aria-hidden="true" />
              )}
              {soldOut ? "Sold Out" : hasReservation ? "Reserved" : "Reserve"}
            </button>

            <button
              className="secondary-button"
              type="button"
              disabled={!hasReservation || Boolean(action)}
              onClick={handleCheckout}
            >
              {action === "checkout" ? (
                <Loader2 className="spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 aria-hidden="true" />
              )}
              Checkout
            </button>
          </div>

          {hasReservation && (
            <div className="reservation-box">
              <span>Reservation expires in</span>
              <strong>{countdown.formatted}</strong>
            </div>
          )}

          {(message || error || order) && (
            <div className={order ? "notice success" : "notice"}>
              {order ? (
                <CheckCircle2 aria-hidden="true" />
              ) : (
                <AlertTriangle aria-hidden="true" />
              )}
              <span>{message || error}</span>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
