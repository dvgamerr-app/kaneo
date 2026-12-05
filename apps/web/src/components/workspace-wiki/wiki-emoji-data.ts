import { queryOptions } from "@tanstack/react-query";

export type WikiEmoji = { emoji: string; label: string; search: string };
export type WikiEmojiGroup = {
  key: string;
  label: string;
  emojis: WikiEmoji[];
};

// Loaded on first open so the emoji dataset stays out of the main bundle.
export const wikiEmojiOptions = queryOptions({
  queryKey: ["wiki-emoji-data"],
  staleTime: Infinity,
  gcTime: Infinity,
  queryFn: async (): Promise<WikiEmojiGroup[]> => {
    const [{ default: data }, { default: messages }] = await Promise.all([
      import("emojibase-data/en/compact.json"),
      import("emojibase-data/en/messages.json"),
    ]);
    const groups = new Map<number, WikiEmojiGroup>();
    for (const group of messages.groups)
      if (group.key !== "component")
        groups.set(group.order, {
          key: group.key,
          label: group.message,
          emojis: [],
        });
    for (const entry of data) {
      if (entry.group === undefined) continue;
      groups.get(entry.group)?.emojis.push({
        emoji: entry.unicode,
        label: entry.label,
        search: [entry.label, ...(entry.tags ?? [])].join(" ").toLowerCase(),
      });
    }
    return [...groups.values()].filter((group) => group.emojis.length);
  },
});
