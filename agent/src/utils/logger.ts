// ============================================================================
// Tempo Autopilot — Structured Logger
// ============================================================================

import winston from "winston";

const { combine, timestamp, printf, colorize } = winston.format;

const autopilotFormat = printf(({ level, message, timestamp, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
  return `${timestamp} [${level}] ${message}${metaStr}`;
});

export const logger = winston.createLogger({
  level: "info",
  format: combine(timestamp({ format: "HH:mm:ss.SSS" }), autopilotFormat),
  transports: [
    new winston.transports.Console({
      format: combine(
        colorize(),
        timestamp({ format: "HH:mm:ss.SSS" }),
        autopilotFormat
      ),
    }),
    new winston.transports.File({
      filename: "autopilot.log",
      maxsize: 5_000_000,
      maxFiles: 3,
    }),
  ],
});
