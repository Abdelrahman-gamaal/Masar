import { createHash, timingSafeEqual } from "node:crypto";

const hash = (value) => createHash("sha256").update(value).digest();

export default function createAccessGuard(password) {
  if (!password) {
    return (req, res, next) => next();
  }

  const expected = hash(Buffer.from(`masar:${password}`).toString("base64"));

  let attempts = 0;
  let resetAt = Date.now() + 60000;

  return (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");

    if (Date.now() >= resetAt) {
      attempts = 0;
      resetAt = Date.now() + 60000;
    }

    if (attempts >= 10) {
      res.setHeader("Retry-After", Math.ceil((resetAt - Date.now()) / 1000));

      return res.status(429).json({
        success: false,
        error: {
          code: "TOO_MANY_ATTEMPTS",
          message: "Try again later",
        },
      });
    }

    const authorization = req.get("Authorization") || "";
    const match = authorization.match(/^Basic\s+(\S+)$/i);

    if (match && timingSafeEqual(hash(match[1]), expected)) {
      const safeMethods = ["GET", "HEAD", "OPTIONS"];

      if (
        !safeMethods.includes(req.method) &&
        req.get("X-Masar-Request") !== "1"
      ) {
        return res.status(403).json({
          success: false,
          error: {
            code: "CSRF_PROTECTION",
            message: "Invalid request",
          },
        });
      }

      return next();
    }
    if (authorization) attempts++;

    res.setHeader("WWW-Authenticate", 'Basic realm="MASAR", charset="UTF-8"');

    return res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Access denied",
      },
    });
  };
}
