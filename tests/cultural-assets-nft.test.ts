import { describe, it, expect, beforeEach } from "vitest";

interface CulturalAsset {
  owner: string;
  metadata: string;
  verified: boolean;
  royalty: number;
  community: string;
}

interface MockContract {
  admin: string;
  verifier: string;
  paused: boolean;
  lastAssetId: bigint;
  culturalAssets: Map<bigint, CulturalAsset>;
  assetOwnership: Map<string, bigint[]>;
  setAdmin(caller: string, newAdmin: string): { value: boolean } | { error: number };
  setVerifier(caller: string, newVerifier: string): { value: boolean } | { error: number };
  setPaused(caller: string, pause: boolean): { value: boolean } | { error: number };
  mintCulturalAsset(caller: string, owner: string, metadata: string, royalty: number, community: string): { value: bigint } | { error: number };
  verifyCulturalAsset(caller: string, assetId: bigint): { value: boolean } | { error: number };
  transferWithRoyalty(caller: string, assetId: bigint, recipient: string, royaltyAmount: number): { value: boolean } | { error: number };
}

const mockContract: MockContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  verifier: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  lastAssetId: 0n,
  culturalAssets: new Map(),
  assetOwnership: new Map(),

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

  mintCulturalAsset(caller: string, owner: string, metadata: string, royalty: number, community: string) {
    if (caller !== this.admin) return { error: 100 };
    if (owner === "SP000000000000000000002Q6VF78" || community === "SP000000000000000000002Q6VF78") return { error: 106 };
    if (metadata.length === 0 || metadata.length > 256) return { error: 105 };
    if (royalty > 10000) return { error: 104 };
    if (this.paused) return { error: 100 };
    const assetId = this.lastAssetId + 1n;
    if (this.culturalAssets.has(assetId)) return { error: 107 };
    this.culturalAssets.set(assetId, { owner, metadata, verified: false, royalty, community });
    const currentAssets = this.assetOwnership.get(owner) || [];
    this.assetOwnership.set(owner, [...currentAssets, assetId]);
    this.lastAssetId = assetId;
    return { value: assetId };
  },

  verifyCulturalAsset(caller: string, assetId: bigint) {
    if (caller !== this.verifier) return { error: 100 };
    if (this.paused) return { error: 100 };
    const asset = this.culturalAssets.get(assetId);
    if (!asset) return { error: 101 };
    if (asset.verified) return { error: 102 };
    this.culturalAssets.set(assetId, { ...asset, verified: true });
    return { value: true };
  },

  transferWithRoyalty(caller: string, assetId: bigint, recipient: string, royaltyAmount: number) {
    if (this.paused) return { error: 100 };
    if (recipient === "SP000000000000000000002Q6VF78") return { error: 106 };
    const asset = this.culturalAssets.get(assetId);
    if (!asset) return { error: 101 };
    if (!asset.verified) return { error: 103 };
    if (caller !== asset.owner) return { error: 100 };
    if (royaltyAmount < asset.royalty) return { error: 104 };
    this.culturalAssets.set(assetId, { ...asset, owner: recipient });
    const oldOwnerAssets = this.assetOwnership.get(asset.owner) || [];
    this.assetOwnership.set(asset.owner, oldOwnerAssets.filter(id => id !== assetId));
    const newOwnerAssets = this.assetOwnership.get(recipient) || [];
    this.assetOwnership.set(recipient, [...newOwnerAssets, assetId]);
    return { value: true };
  },
};

describe("CulturalAssetNFT Contract", () => {
  beforeEach(() => {
    mockContract.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.verifier = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.paused = false;
    mockContract.lastAssetId = 0n;
    mockContract.culturalAssets = new Map();
    mockContract.assetOwnership = new Map();
  });

  it("should mint a new cultural asset", () => {
    const result = mockContract.mintCulturalAsset(
      mockContract.admin,
      "ST2CY5...",
      "Traditional Art",
      500,
      "ST3NB..."
    );
    expect(result).toEqual({ value: 1n });
    expect(mockContract.culturalAssets.get(1n)).toEqual({
      owner: "ST2CY5...",
      metadata: "Traditional Art",
      verified: false,
      royalty: 500,
      community: "ST3NB...",
    });
    expect(mockContract.assetOwnership.get("ST2CY5...")).toEqual([1n]);
  });

  it("should prevent minting with invalid royalty", () => {
    const result = mockContract.mintCulturalAsset(
      mockContract.admin,
      "ST2CY5...",
      "Traditional Art",
      15000,
      "ST3NB..."
    );
    expect(result).toEqual({ error: 104 });
  });

  it("should verify a cultural asset", () => {
    mockContract.mintCulturalAsset(mockContract.admin, "ST2CY5...", "Traditional Art", 500, "ST3NB...");
    const result = mockContract.verifyCulturalAsset(mockContract.verifier, 1n);
    expect(result).toEqual({ value: true });
    expect(mockContract.culturalAssets.get(1n)?.verified).toBe(true);
  });

  it("should transfer with royalty enforcement", () => {
    mockContract.mintCulturalAsset(mockContract.admin, "ST2CY5...", "Traditional Art", 500, "ST3NB...");
    mockContract.verifyCulturalAsset(mockContract.verifier, 1n);
    const result = mockContract.transferWithRoyalty("ST2CY5...", 1n, "ST4PF...", 600);
    expect(result).toEqual({ value: true });
    expect(mockContract.culturalAssets.get(1n)?.owner).toBe("ST4PF...");
    expect(mockContract.assetOwnership.get("ST2CY5...")).toEqual([]);
    expect(mockContract.assetOwnership.get("ST4PF...")).toEqual([1n]);
  });

  it("should prevent transfer with insufficient royalty", () => {
    mockContract.mintCulturalAsset(mockContract.admin, "ST2CY5...", "Traditional Art", 500, "ST3NB...");
    mockContract.verifyCulturalAsset(mockContract.verifier, 1n);
    const result = mockContract.transferWithRoyalty("ST2CY5...", 1n, "ST4PF...", 400);
    expect(result).toEqual({ error: 104 });
  });

  it("should not allow actions when paused", () => {
    mockContract.setPaused(mockContract.admin, true);
    const result = mockContract.mintCulturalAsset(
      mockContract.admin,
      "ST2CY5...",
      "Traditional Art",
      500,
      "ST3NB..."
    );
    expect(result).toEqual({ error: 100 });
  });
});