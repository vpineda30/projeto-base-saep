import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client.js";

const cadeiaConexao = process.env.DATABASE_URL;

if (!cadeiaConexao) {
  throw new Error("Configure DATABASE_URL com o caminho do banco SQLite.");
}

const adaptador = new PrismaBetterSqlite3({ url: cadeiaConexao });

export const banco = new PrismaClient({ adapter: adaptador });
