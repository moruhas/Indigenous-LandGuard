import { describe, it, expect, beforeEach } from "vitest";

interface Proposal {
  proposer: string;
  description: string;
  votesFor: number;
  votesAgainst: number;
  endBlock: number;
  executed: boolean;
}

interface MockContract {
  admin: string;
  paused: boolean;
  lastProposalId: bigint;
  quorum: number;
  proposals: Map<bigint, Proposal>;
  votes: Map<string, boolean>;
  stakedBalances: Map<string, number>;
  proposalIds: Map<string, bigint[]>;
  setAdmin(caller: string, newAdmin: string): { value: boolean } | { error: number };
  setPaused(caller: string, pause: boolean): { value: boolean } | { error: number };
  setQuorum(caller: string, newQuorum: number): { value: boolean } | { error: number };
  joinDao(caller: string, amount: number): { value: boolean } | { error: number };
  createProposal(caller: string, description: string): { value: bigint } | { error: number };
  vote(caller: string, proposalId: bigint, voteFor: boolean): { value: boolean } | { error: number };
  executeProposal(caller: string, proposalId: bigint): { value: boolean } | { error: number };
}

const mockContract: MockContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  lastProposalId: 0n,
  quorum: 5000,
  proposals: new Map(),
  votes: new Map(),
  stakedBalances: new Map(),
  proposalIds: new Map(),

  setAdmin(caller: string, newAdmin: string) {
    if (caller !== this.admin) return { error: 100 };
    if (newAdmin === "SP000000000000000000002Q6VF78") return { error: 105 };
    this.admin = newAdmin;
    return { value: true };
  },

  setPaused(caller: string, pause: boolean) {
    if (caller !== this.admin) return { error: 100 };
    this.paused = pause;
    return { value: true };
  },

  setQuorum(caller: string, newQuorum: number) {
    if (caller !== this.admin) return { error: 100 };
    if (newQuorum <= 0 || newQuorum > 10000) return { error: 106 };
    this.quorum = newQuorum;
    return { value: true };
  },

  joinDao(caller: string, amount: number) {
    if (this.paused) return { error: 100 };
    if (amount <= 0) return { error: 104 };
    this.stakedBalances.set(caller, (this.stakedBalances.get(caller) || 0) + amount);
    return { value: true };
  },

  createProposal(caller: string, description: string) {
    if (this.paused) return { error: 100 };
    if ((this.stakedBalances.get(caller) || 0) <= 0) return { error: 104 };
    if (description.length === 0 || description.length > 256) return { error: 101 };
    const proposalId = this.lastProposalId + 1n;
    if (proposalId >= 1000n) return { error: 101 };
    this.proposals.set(proposalId, {
      proposer: caller,
      description,
      votesFor: 0,
      votesAgainst: 0,
      endBlock: 1440,
      executed: false,
    });
    const currentProposals = this.proposalIds.get(caller) || [];
    this.proposalIds.set(caller, [...currentProposals, proposalId]);
    this.lastProposalId = proposalId;
    return { value: proposalId };
  },

  vote(caller: string, proposalId: bigint, voteFor: boolean) {
    if (this.paused) return { error: 100 };
    const proposal = this.proposals.get(proposalId);
    if (!proposal) return { error: 101 };
    if (proposal.endBlock <= 0) return { error: 103 };
    const voteKey = `${proposalId}-${caller}`;
    if (this.votes.has(voteKey)) return { error: 102 };
    const stake = this.stakedBalances.get(caller) || 0;
    if (stake <= 0) return { error: 104 };
    this.votes.set(voteKey, voteFor);
    this.proposals.set(proposalId, {
      ...proposal,
      votesFor: voteFor ? proposal.votesFor + stake : proposal.votesFor,
      votesAgainst: !voteFor ? proposal.votesAgainst + stake : proposal.votesAgainst,
    });
    return { value: true };
  },

  executeProposal(caller: string, proposalId: bigint) {
    if (this.paused) return { error: 100 };
    const proposal = this.proposals.get(proposalId);
    if (!proposal) return { error: 101 };
    if (proposal.endBlock > 0) return { error: 107 };
    if (proposal.executed) return { error: 101 };
    const totalStaked = Array.from(this.stakedBalances.values()).reduce((sum, val) => sum + val, 0);
    if (proposal.votesFor < (totalStaked * this.quorum) / 10000) return { error: 101 };
    this.proposals.set(proposalId, { ...proposal, executed: true });
    return { value: true };
  },
};

describe("CommunityDAO Contract", () => {
  beforeEach(() => {
    mockContract.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.paused = false;
    mockContract.lastProposalId = 0n;
    mockContract.quorum = 5000;
    mockContract.proposals = new Map();
    mockContract.votes = new Map();
    mockContract.stakedBalances = new Map();
    mockContract.proposalIds = new Map();
  });

  it("should allow joining the DAO", () => {
    const result = mockContract.joinDao("ST2CY5...", 1000);
    expect(result).toEqual({ value: true });
    expect(mockContract.stakedBalances.get("ST2CY5...")).toBe(1000);
  });

  it("should create a proposal", () => {
    mockContract.joinDao("ST2CY5...", 1000);
    const result = mockContract.createProposal("ST2CY5...", "Land use proposal");
    expect(result).toEqual({ value: 1n });
    expect(mockContract.proposals.get(1n)).toEqual({
      proposer: "ST2CY5...",
      description: "Land use proposal",
      votesFor: 0,
      votesAgainst: 0,
      endBlock: 1440,
      executed: false,
    });
  });

  it("should allow voting on a proposal", () => {
    mockContract.joinDao("ST2CY5...", 1000);
    mockContract.createProposal("ST2CY5...", "Land use proposal");
    const result = mockContract.vote("ST2CY5...", 1n, true);
    expect(result).toEqual({ value: true });
    expect(mockContract.proposals.get(1n)?.votesFor).toBe(1000);
  });

  it("should prevent voting twice", () => {
    mockContract.joinDao("ST2CY5...", 1000);
    mockContract.createProposal("ST2CY5...", "Land use proposal");
    mockContract.vote("ST2CY5...", 1n, true);
    const result = mockContract.vote("ST2CY5...", 1n, true);
    expect(result).toEqual({ error: 102 });
  });

  it("should execute a proposal with sufficient votes", () => {
    mockContract.joinDao("ST2CY5...", 1000);
    mockContract.joinDao("ST3NB...", 1000);
    mockContract.createProposal("ST2CY5...", "Land use proposal");
    mockContract.vote("ST2CY5...", 1n, true);
    mockContract.vote("ST3NB...", 1n, true);
    mockContract.proposals.set(1n, { ...mockContract.proposals.get(1n)!, endBlock: 0 });
    const result = mockContract.executeProposal("ST2CY5...", 1n);
    expect(result).toEqual({ value: true });
    expect(mockContract.proposals.get(1n)?.executed).toBe(true);
  });

  it("should not allow actions when paused", () => {
    mockContract.setPaused(mockContract.admin, true);
    const result = mockContract.joinDao("ST2CY5...", 1000);
    expect(result).toEqual({ error: 100 });
  });
});