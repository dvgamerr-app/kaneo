import { ApiError } from "../errors/api-error";

export function wikiDisabled() {
  return new ApiError(403, {
    code: "WIKI_DISABLED",
    message: "Project Wiki is disabled",
  });
}
