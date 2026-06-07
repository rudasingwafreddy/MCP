import { config } from "./config.js";
import { expireReservations } from "./services/reservationService.js";

export function startExpirationScheduler() {
  const timer = setInterval(async () => {
    try {
      const expiredCount = await expireReservations();
      if (expiredCount > 0) {
        console.log(
          JSON.stringify({
            level: "info",
            event: "reservations_expired",
            expiredCount
          })
        );
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          level: "error",
          event: "expiration_sweep_failed",
          message: error instanceof Error ? error.message : "Unknown error"
        })
      );
    }
  }, config.EXPIRY_SWEEP_INTERVAL_MS);

  timer.unref();
  return timer;
}
