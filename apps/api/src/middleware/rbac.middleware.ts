import type { RequestHandler } from "express";

import type { AuthIdentity } from "./auth.middleware.js";

type PlatformRole = AuthIdentity["user"]["platformRole"];

export function requirePlatformRoles(...allowedRoles: PlatformRole[]): RequestHandler {
  return (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");

    if (!req.auth) {
      res.setHeader("WWW-Authenticate", 'Bearer realm="algohire"');

      res.status(401).json({
        success: false,
        message: "Authentication required",
      });

      return;
    }

    if (!allowedRoles.includes(req.auth.user.platformRole)) {
      res.status(403).json({
        success: false,
        message: "Insufficient permissions",
      });

      return;
    }

    next();
  };
}
