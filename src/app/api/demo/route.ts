import "server-only";
import { createDemoHandler } from "@/server/demo/http";
import { createDemoStore } from "@/server/demo/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let store: ReturnType<typeof createDemoStore> | undefined;

const handler = createDemoHandler(() => {
  const key = process.env.BANKINO_DEMO_PARENT_KEY;
  if (!key || !/^[\x21-\x7e]{24,256}$/.test(key)) return null;
  return store ??= createDemoStore(process.env.BANKINO_DEMO_DB_PATH || "bankino-demo.sqlite", key);
}, process.env.BANKINO_DEMO_ORIGIN);

export const GET = handler;
export const POST = handler;
