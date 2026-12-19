import express from "express";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { existsSync } from "node:fs";

import env from "./config/env.js";
import createAccessGuard from "./middlewares/access.middleware.js";
import requestLogger from "./middlewares/request-logger.middleware.js";
import notFound from "./middlewares/not-found.middleware.js";
import errorHandler from "./middlewares/error.middleware.js";

import journeys from "./features/journeys/routes.js";
import roads from "./features/roads/routes.js";
import milestones from "./features/milestones/routes.js";
import resources from "./features/resources/routes.js";
import map from "./features/map/routes.js";
import dashboard from "./features/dashboard/routes.js";

export default function createApp() {
  const app = express();

  app.disable("x-powered-by");

  app.use(requestLogger);
  app.use(createAccessGuard(env.MASAR_ACCESS_PASSWORD));
  app.use(express.json({ limit: "5mb" }));

  app.use("/api/v1", journeys, roads, milestones, resources, map, dashboard);

  app.use("/api", notFound);

  if (env.NODE_ENV === "production") {
    const frontendPath = fileURLToPath(
      new URL("../../frontend/dist/", import.meta.url),
    );

    const indexPath = join(frontendPath, "index.html");

    if (!existsSync(indexPath)) {
      throw new Error("Frontend build not found");
    }

    app.use(express.static(frontendPath));

    app.get("/{*splat}", (req, res, next) => {
      if (!req.accepts("html") || req.path.startsWith("/assets/")) {
        return next();
      }

      res.sendFile(indexPath);
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
