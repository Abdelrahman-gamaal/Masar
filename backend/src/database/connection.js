import sequelizePackage from "sequelize";
import { readFileSync } from "node:fs";
import env from "../config/env.js";

const { Sequelize } = sequelizePackage;

const sequelize = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
  host: env.DB_HOST,
  port: env.DB_PORT,
  dialect: "mysql",
  logging: false,

  dialectOptions: {
    serverPublicKey: readFileSync(
      new URL("../../mysql-server-public.pem", import.meta.url),
      "utf8",
    ),
  },
});

export default sequelize;
