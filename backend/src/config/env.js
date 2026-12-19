import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const positivePort = z.coerce.number().int().min(1).max(65535);

const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    HOST: z.string().min(1).default("127.0.0.1"),
    PORT: positivePort.default(3000),
    LOG_LEVEL: z
      .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
      .default("info"),

    DB_HOST: z.string().min(1).default("127.0.0.1"),
    DB_PORT: positivePort.default(3306),
    DB_NAME: z.string().min(1),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string().min(1),

    MASAR_ACCESS_PASSWORD: z.string().min(32).optional(),
    DB_SERVER_PUBLIC_KEY_BASE64: z.string().min(1).optional(),
  })
  .refine(
    (data) =>
      data.NODE_ENV !== "production" || Boolean(data.MASAR_ACCESS_PASSWORD),
    {
      message: "Access password is required in production",
      path: ["MASAR_ACCESS_PASSWORD"],
    },
  );

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const fields = parsed.error.issues.map((issue) => issue.path.join("."));

  throw new Error(
    "Invalid or missing environment settings: " +
      [...new Set(fields)].join(", "),
  );
}

export default parsed.data;
