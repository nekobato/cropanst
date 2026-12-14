import { app } from "electron";
import log from "electron-log";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { SavedSelection } from "../shared/selection";

function selectionPath(): string {
  return join(app.getPath("userData"), "last-selection.json");
}

export function readSavedSelection(): unknown {
  try {
    return JSON.parse(readFileSync(selectionPath(), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      log.warn("Failed to read the previous selection", error);
    }
    return null;
  }
}

export function writeSavedSelection(selection: SavedSelection): void {
  const destination = selectionPath();
  const temporary = `${destination}.tmp`;
  try {
    writeFileSync(temporary, JSON.stringify(selection), { mode: 0o600 });
    renameSync(temporary, destination);
  } catch (error) {
    log.warn("Failed to save the previous selection", error);
  }
}
