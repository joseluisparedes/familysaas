import { openDB } from "idb";
import type { EstadoItem } from "@/types/hogar";

export interface OfflineMutation {
  id: string;
  itemId: string;
  estado: EstadoItem;
  lugarId?: string;
  precioCentimos?: number;
  cantidadComprada?: string;
  createdAt: string;
}

const DB_NAME = "hogar-offline-db";
const STORE_NAME = "mutations";

async function getDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    },
  });
}

export async function enqueueOfflineMutation(
  mutation: OfflineMutation,
): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.put(STORE_NAME, mutation);
}

export async function listOfflineMutations(): Promise<OfflineMutation[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await getDb();
  return db.getAll(STORE_NAME);
}

export async function clearOfflineMutation(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.delete(STORE_NAME, id);
}
