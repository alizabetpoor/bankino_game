import { randomBytes } from "node:crypto";

export function demoConfig(env: Record<string, string | undefined>) {
  const explicitKey = env.BANKINO_DEMO_PARENT_KEY;
  const localOnly = explicitKey === undefined && env.NODE_ENV === "development" && !env.BANKINO_DEMO_ORIGIN && !env.CI;
  const key = localOnly ? env.BANKINO_DEMO_LOCAL_PARENT_KEY : explicitKey;
  if (!key || !(localOnly ? /^[a-f0-9]{64}$/ : /^[\x21-\x7e]{24,256}$/).test(key)) return null;
  return { key, localOnly, origin: env.BANKINO_DEMO_ORIGIN || undefined };
}

export function planDemoDev(env: Record<string, string | undefined>, args: string[]) {
  const hasHostname = args.some((arg) => /^(?:--hostname(?:=|$)|-H)/.test(arg));
  // Only the known local invocation (optionally with a port) can get an automatic key.
  const localArgs = args.length === 0 || (args.length === 1 && /^--port=\d{1,5}$/.test(args[0])) ||
    (args.length === 2 && ["-p", "--port"].includes(args[0]) && /^\d{1,5}$/.test(args[1]));
  const localKey = localArgs && env.BANKINO_DEMO_PARENT_KEY === undefined && !env.BANKINO_DEMO_ORIGIN &&
    !env.CI && (!env.NODE_ENV || env.NODE_ENV === "development") ? randomBytes(32).toString("hex") : undefined;
  return {
    args: ["dev", "--webpack", ...(hasHostname ? [] : ["--hostname", "127.0.0.1"]), ...args],
    localKey,
  };
}
