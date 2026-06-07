import { createApp } from "./app.js";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { startExpirationScheduler } from "./scheduler.js";

const app = createApp();
const server = app.listen(config.PORT, () => {
  console.log(
    JSON.stringify({
      level: "info",
      event: "server_started",
      port: config.PORT
    })
  );
});

startExpirationScheduler();

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
