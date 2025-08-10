import { describe, it, expect, beforeEach } from "vitest";

interface LandTitle {
  owner: string;
  metadata: string;
  verified: boolean;
  geolocation: string;
}

interface MockContract {
  admin: string;
  verifier: string;
  paused: boolean;
  lastTitleId: bigint;
  landTitles: Map<bigint, LandTitle>;
  titleOwnership: Map<string, bigint[]>;
  setAdmin(caller: string, newAdmin: string): { value: boolean } | { error: number };
  setVerifier(caller: string, newVerifier: string): { value: boolean } | { error: number };
  setPaused(caller: string, pause: boolean): { value: boolean } | { error: number };
  mintLandTitle(caller: string, owner: string, metadata: string, geolocation: string): { value: bigint } | { error: number };
  verifyLandTitle(caller: string, titleId: bigint): { value: boolean } | { error: number };
  transferLandTitle(caller: string, titleId: bigint, recipient: string): { value: boolean } | { error: number };
}

const mockContract: MockContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  verifier: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  lastTitleId: 0n,
  landTitles: new Map(),
  titleOwnership: new Map(),

  setAdmin(caller: string, newAdmin: string) {
    if (caller !== this.admin) return { error: 100 };
    if (newAdmin === "SP000000000000000000002Q6VF78") return { error: 106 };
    this.admin = newAdmin;
    return { value: true };
  },

  setVerifier(caller: string, newVerifier: string) {
    if (caller !== this.admin) return { error: 100 };
    if (newVerifier === "SP000000000000000000002Q6VF78") return { error: 106 };
    this.verifier = newVerifier;
    return { value: true };
  },

  setPaused(caller: string, pause: boolean) {
    if (caller !== this.admin) return { error: 100 };
    this.paused = pause;
    return { value: true };
  },

  mintLandTitle(caller: string, owner: string, metadata: string, geolocation: string) {
    if (caller !== this.admin) return { error: 100 };
    if (owner === "SP000000000000000000002Q6VF78") return { error: 106 };
    if (metadata.length === 0 || metadata.length > 256) return { error: 105 };
    if (geolocation.length === 0 || geolocation.length > 64) return { error: 105 };
    if (this.paused) return { error: 100 };
    const titleId = this.lastTitleId + 1n;
    if (this.landTitles.has(titleId)) return { error: 107 };
    this.landTitles.set(titleId, { owner, metadata, verified: false, geolocation });
    const currentTitles = this.titleOwnership.get(owner) || [];
    this.titleOwnership.set(owner, [...currentTitles, titleId]);
    this.lastTitleId = titleId;
    return { value: titleId };
  },

  verifyLandTitle(caller: string, titleId: bigint) {
    if (caller !== this.verifier) return { error: 100 };
    if (this.paused) return { error: 100 };
    const title = this.landTitles.get(titleId);
    if (!title) return { error: 101 };
    if (title.verified) return { error: 102 };
    this.landTitles.set(titleId, { ...title, verified: true });
    return { value: true };
  },

  transferLandTitle(caller: string, titleId: bigint, recipient: string) {
    if (this.paused) return { error: 100 };
    if (recipient === "SP000000000000000000002Q6VF78") return { error: 106 };
    const title = this.landTitles.get(titleId);
    if (!title) return { error: 101 };
    if (!title.verified) return { error: 103 };
    if (caller !== this.admin && caller !== title.owner) return { error: 100 };
    this.landTitles.set(titleId, { ...title, owner: recipient });
    const oldOwnerTitles = this.titleOwnership.get(title.owner) || [];
    this.titleOwnership.set(title.owner, oldOwnerTitles.filter(id => id !== titleId));
    const newOwnerTitles = this.titleOwnership.get(recipient) || [];
    this.titleOwnership.set(recipient, [...newOwnerTitles, titleId]);
    return { value: true };
  },
};

describe("LandTitleNFT Contract", () => {
  beforeEach(() => {
    mockContract.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.verifier = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.paused = false;
    mockContract.lastTitleId = 0n;
    mockContract.landTitles = new Map();
    mockContract.titleOwnership = new Map();
  });

  it("should mint a new land title", () => {
    const result = mockContract.mintLandTitle(
      mockContract.admin,
      "ST2CY5...",
      "Land in Amazon",
      "lat:10,long:20"
    );
    expect(result).toEqual({ value: 1n });
    expect(mockContract.landTitles.get(1n)).toEqual({
      owner: "ST2CY5...",
      metadata: "Land in Amazon",
      verified: false,
      geolocation: "lat:10,long:20",
    });
    expect(mockContract.titleOwnership.get("ST2CY5...")).toEqual([1n]);
  });

  it("should prevent minting with invalid metadata", () => {
    const result = mockContract.mintLandTitle(mockContract.admin, "ST2CY5...", "", "lat:10,long:20");
    expect(result).toEqual({ error: 105 });
  });

  it("should verify a land title", () => {
    mockContract.mintLandTitle(mockContract.admin, "ST2CY5...", "Land in Amazon", "lat:10,long:20");
    const result = mockContract.verifyLandTitle(mockContract.verifier, 1n);
    expect(result).toEqual({ value: true });
    expect(mockContract.landTitles.get(1n)?.verified).toBe(true);
  });

  it("should prevent verifying an already verified title", () => {
    mockContract.mintLandTitle(mockContract.admin, "ST2CY5...", "Land in Amazon", "lat:10,long:20");
    mockContract.verifyLandTitle(mockContract.verifier, 1n);
    const result = mockContract.verifyLandTitle(mockContract.verifier, 1n);
    expect(result).toEqual({ error: 102 });
  });

  it("should transfer a verified land title", () => {
    mockContract.mintLandTitle(mockContract.admin, "ST2CY5...", "Land in Amazon", "lat:10,long:20");
    mockContract.verifyLandTitle(mockContract.verifier, 1n);
    const result = mockContract.transferLandTitle("ST2CY5...", 1n, "ST3NB...");
    expect(result).toEqual({ value: true });
    expect(mockContract.landTitles.get(1n)?.owner).toBe("ST3NB...");
    expect(mockContract.titleOwnership.get("ST2CY5...")).toEqual([]);
    expect(mockContract.titleOwnership.get("ST3NB...")).toEqual([1n]);
  });

  it("should prevent transfer of unverified title", () => {
    mockContract.mintLandTitle(mockContract.admin, "ST2CY5...", "Land in Amazon", "lat:10,long:20");
    const result = mockContract.transferLandTitle("ST2CY5...", 1n, "ST3NB...");
    expect(result).toEqual({ error: 103 });
  });

  it("should not allow actions when paused", () => {
    mockContract.setPaused(mockContract.admin, true);
    const result = mockContract.mintLandTitle(
      mockContract.admin,
      "ST2CY5...",
      "Land in Amazon",
      "lat:10,long:20"
    );
    expect(result).toEqual({ error: 100 });
  });
});