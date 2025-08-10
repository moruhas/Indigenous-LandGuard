# Indigenous LandGuard

A blockchain-powered platform to protect indigenous land rights and cultural heritage through transparent, immutable records and community-driven governance. Built on Stacks with Clarity smart contracts, LandGuard empowers indigenous communities to secure land titles, preserve cultural assets, and monitor encroachments.

---

## Overview

Indigenous LandGuard addresses the challenges of land encroachment, cultural exploitation, and lack of transparent governance for indigenous communities. It leverages the Stacks blockchain for secure, scalable, and decentralized solutions, using four main Clarity smart contracts to create a robust ecosystem:

1. **LandTitleNFT** – Issues and verifies tokenized land titles as non-fungible tokens (NFTs).
2. **CulturalAssetNFT** – Manages tokenized cultural artifacts with royalty enforcement.
3. **CommunityDAO** – Enables community governance through token-weighted voting.
4. **EncroachmentMonitor** – Tracks and resolves land encroachment alerts with verified evidence.

---

## Features

- **Tokenized Land Titles** as NFTs for immutable ownership records
- **Cultural Asset Protection** with NFTs ensuring royalties for communities
- **Community-Driven Governance** via a DAO for transparent decision-making
- **Encroachment Monitoring** with alerts linked to verified land titles
- **Crowdfunding Support** through NFT sales for legal and preservation efforts
- **Decentralized Storage** using Gaia (Stacks’ storage system) or IPFS for land and cultural data
- **Verifiable Transparency** with all actions logged on the Stacks blockchain
- **Scalable and Low-Cost** transactions leveraging Stacks’ microblock architecture

---

## Smart Contracts

### LandTitleNFT
- Mints NFTs representing indigenous land titles with metadata (e.g., geolocation, description)
- Verifies titles through a trusted entity (e.g., NGO or legal body)
- Restricts transfers to maintain community ownership
- Stores metadata on Gaia/IPFS for decentralization

### CulturalAssetNFT
- Mints NFTs for cultural artifacts or knowledge (e.g., traditional designs, oral histories)
- Enforces royalty payments for commercial use via smart contract logic
- Supports crowdfunding through NFT sales
- Metadata stored on Gaia/IPFS for accessibility

### CommunityDAO
- Enables token-weighted voting for community decisions (e.g., land use, legal actions)
- Manages proposals with quorum and deadline requirements
- Distributes governance tokens ($LANDG) for staking and participation
- Integrates with EncroachmentMonitor for alert resolution

### EncroachmentMonitor
- Records encroachment alerts linked to LandTitleNFTs
- Stores evidence (e.g., satellite imagery) on Gaia/IPFS
- Allows resolution of alerts via CommunityDAO votes
- Ensures only verified land titles trigger alerts

---

## Installation

1. Install [Clarinet CLI](https://docs.hiro.so/clarinet/getting-started) for Stacks development:
   ```bash
   npm install -g @hirosystems/clarinet
   ```
2. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/indigenous-landguard.git
   ```
3. Navigate to the project directory:
   ```bash
   cd indigenous-landguard
   ```
4. Run tests to verify contract functionality:
   ```bash
   clarinet test
   ```
5. Deploy contracts to a Stacks testnet:
   ```bash
   clarinet deploy
   ```

---

## Usage

Each smart contract is designed to operate independently but integrates seamlessly to form the Indigenous LandGuard ecosystem. Below is a brief guide to interacting with the contracts:

- **LandTitleNFT**: Call `mint-land-title` to create a new land title NFT, specifying community address and metadata (e.g., geolocation). Use `verify-land-title` to validate with a trusted verifier.
- **CulturalAssetNFT**: Call `mint-cultural-asset` to tokenize cultural artifacts, setting royalty percentages. Use `transfer-with-royalty` for sales with automatic royalty payouts.
- **CommunityDAO**: Call `join-dao` to stake $LANDG tokens, `create-proposal` to propose actions, and `vote` to participate in governance. Execute proposals with `execute-proposal`.
- **EncroachmentMonitor**: Call `report-encroachment` to log alerts with evidence URIs. Resolve alerts via `resolve-alert` after DAO approval.

Refer to individual contract documentation in the `/contracts` folder for detailed function signatures, parameters, and examples.

---

## Prerequisites

- **Stacks Wallet**: Install a Stacks-compatible wallet (e.g., Hiro Wallet) for interacting with the platform.
- **Node.js**: Required for Clarinet and testing dependencies.
- **Gaia/IPFS**: Optional for decentralized storage of metadata and evidence.
- **Testnet STX**: Obtain testnet STX tokens from a Stacks faucet for deployment and testing.

---

## Development Notes

- **Blockchain**: Built on Stacks for Bitcoin-secured transactions and scalability via microblocks.
- **Storage**: Uses Gaia for decentralized storage, with IPFS as a fallback for broader compatibility.
- **Testing**: Comprehensive test suites included in the `/tests` folder, covering edge cases and integration scenarios.
- **Security**: Contracts use Clarity’s type safety and explicit error handling to prevent vulnerabilities.

---

## Future Enhancements

- **Zero-Knowledge Proofs**: Add privacy for sensitive community data.
- **Satellite Data Integration**: Automate encroachment alerts with real-time satellite feeds.
- **Mobile App**: Develop a user-friendly interface for communities to interact with the platform.
- **Global Expansion**: Support multiple indigenous communities with localized governance models.

---

## License

MIT License
