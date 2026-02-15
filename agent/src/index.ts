// ============================================================================
// Tempo Autopilot — Entry Point
// ============================================================================

import { loadConfig } from "./config.js";
import { createTempoClient } from "./client.js";
import { AutopilotAgent } from "./agent.js";
import { createApiServer } from "./api.js";
import { logger } from "./utils/logger.js";

async function main() {
  logger.info("╔═══════════════════════════════════════════╗");
  logger.info("║     TEMPO AUTOPILOT                       ║");
  logger.info("║     Autonomous Liquidity Engine            ║");
  logger.info("╚═══════════════════════════════════════════╝");

  // Load configuration
  const config = loadConfig();
  logger.info("Configuration loaded");

  // Create Tempo client
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    logger.error("PRIVATE_KEY not set in environment");
    process.exit(1);
  }

  const client = createTempoClient(privateKey);
  logger.info(`Agent wallet: ${client.account.address}`);

  // Create agent
  const agent = new AutopilotAgent(client, config);

  // Start API server (for dashboard)
  const server = createApiServer(agent, config);

  // Graceful shutdown
  const shutdown = async () => {
    logger.info("Received shutdown signal");
    await agent.stop();
    server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Start the autopilot
  await agent.start();
}

main().catch((error) => {
  logger.error("Fatal error", { error: String(error) });
  process.exit(1);
});
