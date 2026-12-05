import type { User as BetterAuthUser } from "better-auth/types";

export type User = BetterAuthUser & {
  locale?: string | null;
  twoFactorEnabled?: boolean | null;
  role?: string | null;
};
