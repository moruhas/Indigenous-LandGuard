import { describe, it, expect, beforeEach } from "vitest";

interface Alert {
  titleId: number;
  reporter: string;
  evidence: string;
  resolved: boolean;
  resolutionId: bigint | null;
}

interface MockContract {
  admin: string;
  paused: boolean;
  lastAlertId: bigint;
  alerts: Map<bigint, Alert>;
  alertIds: Map<string, bigint[]>;
  setAdmin(caller: string, newAdmin: string): { value: boolean } | { error: number };
  setPaused(caller: string, pause: boolean): { value: boolean } | { error: number };
  reportEncroachment(caller: string, titleId: number, evidence: string, titleVerified: boolean, titleOwner: string): { value: bigint } | { error: number };
  resolveAlert(caller: string, alertId: bigint, resolutionId: bigint, proposalExecuted: boolean): { value: boolean } | { error: number };
}

const mockContract: MockContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  lastAlertId: 0n,
  alerts: new Map(),
  alertIds: new Map(),

  setAdmin(caller: string, newAdmin: string) {
    if (caller !== this.admin) return { error: 100 };
    if (newAdmin === "SP000000000000000000002Q6VF78") return { error: 104 };
    this.admin = newAdmin;
    return { value: true };
  },

  setPaused(caller: string, pause: boolean) {
    if (caller !== this.admin) return { error: 100 };
    this.paused = pause;
    return { value: true };
  },

  reportEncroachment(caller: string, titleId: number, evidence: string, titleVerified: boolean, titleOwner: string) {
    if (this.paused) return { error: 100 };
    if (evidence.length === 0 || evidence.length > 256) return { error: 105 };
    if (!titleVerified) return { error: 102 };
    if (caller !== titleOwner) return { error: 100 };
    const alertId = this.lastAlertId + 1n;
    if (this.alerts.has(alertId)) return { error: 103 };
    this.alerts.set(alertId, { titleId, reporter: caller, evidence, resolved: false, resolutionId: null });
    const currentAlerts = this.alertIds.get(caller) || [];
    this.alertIds.set(caller, [...currentAlerts, alertId]);
    this.lastAlertId = alertId;
    return { value: alertId };
  },

  resolveAlert(caller: string, alertId: bigint, resolutionId: bigint, proposalExecuted: boolean) {
    if (this.paused) return { error: 100 };
    const alert = this.alerts.get(alertId);
    if (!alert) return { error: 101 };
    if (alert.resolved) return { error: 106 };
    if (!proposalExecuted) return { error: 101 };
    this.alerts.set(alertId, { ...alert, resolved: true, resolutionId });
    return { value: true };
  },
};

describe("EncroachmentMonitor Contract", () => {
  beforeEach(() => {
    mockContract.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.paused = false;
    mockContract.lastAlertId = 0n;
    mockContract.alerts = new Map();
    mockContract.alertIds = new Map();
  });

  it("should report an encroachment", () => {
    const result = mockContract.reportEncroachment(
      "ST2CY5...",
      1,
      "Satellite imagery URI",
      true,
      "ST2CY5..."
    );
    expect(result).toEqual({ value: 1n });
    expect(mockContract.alerts.get(1n)).toEqual({
      titleId: 1,
      reporter: "ST2CY5...",
      evidence: "Satellite imagery URI",
      resolved: false,
      resolutionId: null,
    });
    expect(mockContract.alertIds.get("ST2CY5...")).toEqual([1n]);
  });

  it("should prevent reporting with invalid evidence", () => {
    const result = mockContract.reportEncroachment("ST2CY5...", 1, "", true, "ST2CY5...");
    expect(result).toEqual({ error: 105 });
  });

  it("should resolve an alert", () => {
    mockContract.reportEncroachment("ST2CY5...", 1, "Satellite imagery URI", true, "ST2CY5...");
    const result = mockContract.resolveAlert("ST2CY5...", 1n, 1n, true);
    expect(result).toEqual({ value: true });
    expect(mockContract.alerts.get(1n)?.resolved).toBe(true);
    expect(mockContract.alerts.get(1n)?.resolutionId).toBe(1n);
  });

  it("should prevent resolving an already resolved alert", () => {
    mockContract.reportEncroachment("ST2CY5...", 1, "Satellite imagery URI", true, "ST2CY5...");
    mockContract.resolveAlert("ST2CY5...", 1n, 1n, true);
    const result = mockContract.resolveAlert("ST2CY5...", 1n, 1n, true);
    expect(result).toEqual({ error: 106 });
  });

  it("should not allow actions when paused", () => {
    mockContract.setPaused(mockContract.admin, true);
    const result = mockContract.reportEncroachment(
      "ST2CY5...",
      1,
      "Satellite imagery URI",
      true,
      "ST2CY5..."
    );
    expect(result).toEqual({ error: 100 });
  });
});