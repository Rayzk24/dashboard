import { describe, expect, it } from "vitest";
import { financeMetricTone, preferredFreelanceClient } from "./finance";
import { frenchWeekRange } from "./format";
import type { Client, WorkSession } from "../types/domain";

describe("dashboard polish", () => {
  it("uses the same color semantics for amounts and keeps zero neutral", () => {
    expect(financeMetricTone("valued", 12)).toBe("blue");
    expect(financeMetricTone("valued", 0)).toBe("");
    expect(financeMetricTone("received", 12)).toBe("green");
    expect(financeMetricTone("remaining", 12)).toBe("amber");
    expect(financeMetricTone("received", 0)).toBe("");
    expect(financeMetricTone("remaining", 0)).toBe("");
  });

  it("uses concise French week ranges and retains month and year boundaries", () => {
    expect(frenchWeekRange("2026-12-14", "2026-12-20", "2026")).toBe("Du 14 au 20 déc.");
    expect(frenchWeekRange("2026-11-30", "2026-12-06", "2026")).toBe("Du 30 nov. au 6 déc.");
    expect(frenchWeekRange("2026-12-28", "2027-01-03", "2026")).toBe("Du 28 déc. 2026 au 3 janv. 2027");
  });

  it("restores a valid client, otherwise prioritizes recent work without mutating sessions", () => {
    const clients = [{ id: "idle" }, { id: "active" }] as Client[];
    const sessions = [
      { id: "a", client_id: "idle", session_date: "2026-12-10", created_at: "2026-12-10T18:00:00Z" },
      { id: "b", client_id: "active", session_date: "2026-12-18", created_at: "2026-12-18T18:00:00Z" },
    ] as WorkSession[];
    expect(preferredFreelanceClient(clients, sessions, "idle")?.id).toBe("idle");
    expect(preferredFreelanceClient(clients, sessions, "archived")?.id).toBe("active");
    expect(preferredFreelanceClient(clients, [], "")?.id).toBe("idle");
    expect(preferredFreelanceClient([], sessions, "")).toBeUndefined();
    expect(sessions.map(x => x.id)).toEqual(["a", "b"]);
  });
});
