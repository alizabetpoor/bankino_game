import "server-only";
import { demoConfig } from "@/server/demo/config";
import { createDemoHandler } from "@/server/demo/http";
import { createDemoStore } from "@/server/demo/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let store: ReturnType<typeof createDemoStore> | undefined;
const config = demoConfig(process.env);

const handler = createDemoHandler(() => {
  if (!config) return null;
  return store ??= createDemoStore(process.env.BANKINO_DEMO_DB_PATH || "bankino-demo.sqlite", config.key);
}, config?.origin || process.env.BANKINO_DEMO_ORIGIN, config?.localOnly);

export const GET = handler;
export const POST = handler;
