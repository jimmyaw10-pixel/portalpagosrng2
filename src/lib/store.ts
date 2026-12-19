import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { PaymentRecord } from "@/types/wompi";

const filePath = path.join(process.cwd(), "data", "history.json");
let queue: Promise<void> = Promise.resolve();

async function readAll(): Promise<PaymentRecord[]> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as PaymentRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function listHistory(): Promise<PaymentRecord[]> {
  const records = await readAll();
  return records.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function saveHistory(record: PaymentRecord) {
  queue = queue.then(async () => {
    const records = await readAll();
    const index = records.findIndex(
      (item) =>
        item.reference === record.reference ||
        (record.transactionId && item.transactionId === record.transactionId),
    );
    if (index >= 0) {
      records[index] = { ...records[index], ...record, updatedAt: record.updatedAt };
    } else {
      records.unshift(record);
    }
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(records.slice(0, 800), null, 2), "utf8");
  });
  return queue;
}

export function sanitizeOperatorId(value: unknown) {
  return String(value ?? "")
    .trim()
    .replace(/[<>]/g, "")
    .slice(0, 80);
}
