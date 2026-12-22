/**
 * Topics whose label is not shown on cards or among the filters.
 *
 * This hides the label only, never the plugin: a plugin with these topics is
 * still listed, and search still finds it by them. To leave a plugin out of
 * the list, use blocklist.txt.
 *
 * One topic per line, in lower case as GitHub has them. "*" stands for any
 * characters, or none: "*herdr*" covers herdr, herdr-plugin and my-herdr.
 */
export const HIDDEN_TOPIC_LABELS: readonly string[] = [
  // Too broad to tell plugins apart.
  "rex",
  "rex-terminal",
  "rex-plugin",
  "terminal",
  "plugin",
  "terminal-multiplexer",
  // Rex is scripted in Lua, so most plugins carry it.
  "lua",
  // True of nearly every plugin, or about how it is built and released
  // rather than what it does.
  "macos",
  "developer-tools",
  "productivity",
  "auto-release",
  "ratatui",
  // The maker of Rex.
  "*superlogical*",
  // Another multiplexer: says what else a plugin supports, not what it does in Rex.
  "*herdr*",
];
