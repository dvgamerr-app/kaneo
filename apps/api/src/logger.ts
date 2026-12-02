import { format } from "node:util";
import pino, { type Logger } from "pino";
import pretty from "pino-pretty";

// One line per entry, so logs stay greppable and one-line-per-event in shippers.
const oneLine = (text: string) => text.replace(/\r?\n\s*/g, " ⏎ ");

export function createLogger(destination: NodeJS.WritableStream | number = 1) {
  return pino(
    { level: process.env.LOG_LEVEL || "info" },
    pretty({
      singleLine: true,
      sync: true,
      destination: destination as never,
      colorize: process.stdout.isTTY === true,
      translateTime: "SYS:yyyy-mm-dd HH:MM:ss.l",
      ignore: "pid,hostname",
    }),
  );
}

export const logger = createLogger();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

type Level = "debug" | "info" | "warn" | "error";

function write(target: Logger, level: Level, args: unknown[]) {
  // A plain object becomes structured fields instead of being inlined in text.
  const at = args.findIndex(isPlainObject);
  if (at !== -1) {
    const others = args.filter((_, index) => index !== at);
    target[level](args[at] as object, oneLine(format(...others)));
    return;
  }
  const [first, ...rest] = args;
  // Errors are folded into the message so the stack stays on the same line.
  const text =
    first instanceof Error
      ? format(...rest, first.stack ?? first.message)
      : format(...args);
  target[level](oneLine(text));
}

// Existing code logs through console.*; route it through pino without
// rewriting every call site. Call once at process start.
export function routeConsoleToLogger(target: Logger = logger) {
  console.debug = (...args) => write(target, "debug", args);
  console.log = (...args) => write(target, "info", args);
  console.info = (...args) => write(target, "info", args);
  console.warn = (...args) => write(target, "warn", args);
  console.error = (...args) => write(target, "error", args);
}
