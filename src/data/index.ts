import type { Team } from "../types";
import teamsJson from "./teams.json";

export function loadTeams(): Team[] {
  return teamsJson as unknown as Team[];
}
