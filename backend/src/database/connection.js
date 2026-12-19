import sequelizePackage from "sequelize";
import { readFileSync } from "node:fs";
import { createPublicKey } from "node:crypto";
import env from "../config/env.js";

const { Sequelize } = sequelizePackage;

const serverPublicKey = env.DB_SERVER_PUBLIC_KEY_BASE64
  ? Buffer.from(env.DB_SERVER_PUBLIC_KEY_BASE64, "base64").toString("utf8")
  : readFileSync(
      new URL("../../mysql-server-public.pem", import.meta.url),
      "utf8",
    );

createPublicKey(serverPublicKey);

const sequelize = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
  host: env.DB_HOST,
  port: env.DB_PORT,
  dialect: "mysql",
  logging: false,

  dialectOptions: {
    serverPublicKey,
  },
});

export default sequelize;
