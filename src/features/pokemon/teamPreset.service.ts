import {
  MAX_PRESET_NAME_LENGTH,
  type TeamPresetEntity,
} from "../../domain/entities/teamPreset.entity.js";
import { t, type BotLocale } from "../common/i18n.js";

export type ParsedTeamCommand =
  | { action: "hub" }
  | { action: "rename"; target: string; newName: string }
  | { action: "error"; message: string };

export function parseTeamCommand(rawText: string, locale: BotLocale = "en"): ParsedTeamCommand {
  const parts = rawText.trim().split(/\s+/).slice(1);
  if (parts.length === 0) {
    return { action: "hub" };
  }

  const sub = parts[0]?.toLowerCase() ?? "";
  const rest = parts.slice(1);

  if (sub === "rename" || sub === "renombrar") {
    const joined = rest.join(" ").trim();
    if (joined.includes("->")) {
      const [left = "", right = ""] = joined.split("->", 2);
      const target = left.trim();
      const newName = right.trim();
      if (!target || !newName) {
        return { action: "error", message: t(locale, "team.renameArrowUsage") };
      }
      if (newName.length > MAX_PRESET_NAME_LENGTH) {
        return {
          action: "error",
          message: t(locale, "team.nameTooLong", { max: MAX_PRESET_NAME_LENGTH }),
        };
      }
      return { action: "rename", target, newName };
    }

    if (rest.length < 2) {
      return { action: "error", message: t(locale, "team.renameUsage") };
    }
    const target = rest[0]!;
    const newName = rest.slice(1).join(" ").trim();
    if (newName.length > MAX_PRESET_NAME_LENGTH) {
      return {
        action: "error",
        message: t(locale, "team.nameTooLong", { max: MAX_PRESET_NAME_LENGTH }),
      };
    }
    return { action: "rename", target, newName };
  }

  return { action: "hub" };
}

export function resolvePresetTarget(
  presets: TeamPresetEntity[],
  target: string,
): TeamPresetEntity | undefined {
  const clean = target.trim();
  if (/^\d+$/.test(clean)) {
    const idx = Number(clean) - 1;
    if (idx >= 0 && idx < presets.length) {
      return presets[idx];
    }
  }
  const lower = clean.toLowerCase();
  return presets.find((p) => p.name.toLowerCase() === lower);
}
