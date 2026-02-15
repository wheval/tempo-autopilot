// ============================================================================
// Tempo Autopilot — REST API Server
// ============================================================================
// Exposes agent state to the dashboard via HTTP endpoints.

import express from "express";
import cors from "cors";
import type { AutopilotAgent } from "./agent.js";
import type { AutopilotConfig } from "./types.js";
import { logger } from "./utils/logger.js";

export function createApiServer(agent: AutopilotAgent, config: AutopilotConfig) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // --- Health Check ---
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: Date.now() });
  });

  // --- Full Agent State (primary endpoint for dashboard) ---
  app.get("/api/state", (_req, res) => {
    const state = agent.getState();
    // Convert BigInts to strings for JSON serialization
    res.json(serializeBigInts(state));
  });

  // --- Recent Decisions ---
  app.get("/api/decisions", (req, res) => {
    const limit = parseInt(req.query.limit as string) || 50;
    res.json(agent.getDecisions(limit));
  });

  // --- Pause Agent ---
  app.post("/api/pause", (_req, res) => {
    agent.pause();
    res.json({ success: true, mode: "PAUSED" });
  });

  // --- Resume Agent ---
  app.post("/api/resume", (_req, res) => {
    agent.resume();
    res.json({ success: true, mode: "RESUMING" });
  });

  // --- Update Config ---
  app.post("/api/config", (req, res) => {
    const updates = req.body;
    agent.updateConfig(updates);
    res.json({ success: true, config: agent.getState().config });
  });

  // --- Performance Summary ---
  app.get("/api/performance", (_req, res) => {
    const state = agent.getState();
    res.json(serializeBigInts(state.performance));
  });

  // Start server
  const server = app.listen(config.apiPort, () => {
    logger.info(`API server running on http://localhost:${config.apiPort}`);
  });

  return server;
}

/**
 * Recursively convert BigInt values to strings for JSON serialization.
 */
function serializeBigInts(obj: unknown): unknown {
  if (typeof obj === "bigint") {
    return obj.toString();
  }
  if (Array.isArray(obj)) {
    return obj.map(serializeBigInts);
  }
  if (obj !== null && typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = serializeBigInts(value);
    }
    return result;
  }
  return obj;
}
