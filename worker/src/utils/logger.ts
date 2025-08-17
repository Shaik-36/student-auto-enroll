import winston from "winston"
import path from "path"
import fs from "fs"

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json(),
  ),
  defaultMeta: { service: "freecourses-worker" },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(winston.format.colorize(), winston.format.simple()),
    }),
  ],
})

if (process.env.NODE_ENV === "production") {
  try {
    // Use /tmp directory which is writable in most containerized environments
    const logDir = "/tmp/logs"

    // Create log directory if it doesn't exist
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true })
    }

    logger.add(
      new winston.transports.File({
        filename: path.join(logDir, "error.log"),
        level: "error",
      }),
    )
    logger.add(
      new winston.transports.File({
        filename: path.join(logDir, "combined.log"),
      }),
    )
  } catch (error) {
    logger.warn("File logging disabled due to permission issues, using console only", { error })
  }
}
