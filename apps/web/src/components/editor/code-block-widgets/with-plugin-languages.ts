import type { CodeLanguageOption } from "./code-language-picker";

/**
 * Adds the languages enabled plugins draw, like `dbml`, to a code block
 * language list that does not have them, so a block can be switched to them.
 */
export function withPluginLanguages(
  options: readonly CodeLanguageOption[],
  pluginLanguages: ReadonlySet<string>,
): CodeLanguageOption[] {
  const known = new Set(options.map((option) => option.value));
  const added = [...pluginLanguages]
    .filter((language) => !known.has(language))
    .map((language) => ({ value: language, label: language.toUpperCase() }));
  return [...options, ...added];
}
