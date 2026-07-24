import { Db, MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB ?? "yep_reports";

type MongoCache = {
  client?: MongoClient;
  promise?: Promise<MongoClient>;
};

const globalForMongo = globalThis as typeof globalThis & {
  _mongoCache?: MongoCache;
};

const cache = globalForMongo._mongoCache ?? {};
globalForMongo._mongoCache = cache;

export async function getDb(): Promise<Db> {
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (cache.client) {
    return cache.client.db(dbName);
  }

  if (!cache.promise) {
    cache.promise = new MongoClient(uri).connect();
  }

  cache.client = await cache.promise;
  return cache.client.db(dbName);
}
