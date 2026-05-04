# Decentralized Freelancing Platform (Demo)

Final year college project demo:
- Smart contract escrow
- Simplified DAO dispute voting
- React frontend
- Node/Express backend
- MongoDB storage

## 1) Smart Contract

File: `contracts/Escrow.sol`

Core functions implemented:
- `createJob()`
- `depositFunds()`
- `submitWork()`
- `approveWork()`
- `releasePayment()`
- `raiseDispute()`

Additional for DAO voting:
- `voteOnDispute(jobId, vote)` where `1 = pay freelancer`, `2 = refund client`
- automatic majority resolution

## 2) Hardhat Setup + Deploy

### Install dependencies (root)

```bash
npm install
```

### Compile contract

```bash
npm run compile
```

### Start local blockchain

```bash
npm run node
```

### Deploy contract (new terminal)

```bash
npm run deploy
```

Copy the printed `Escrow contract address`.

## 3) Backend API (Node.js + MongoDB)

Folder: `backend`

### Setup

```bash
cd backend
npm install
cp .env.example .env
```

If `cp` does not work on Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

### Start backend

```bash
npm run dev
```

Backend runs on `http://localhost:5000`.

### Required APIs

Implemented endpoints:
- `POST /api/job` (create job)
- `GET /api/jobs` (list jobs)
- `POST /api/apply` (apply to job)
- `POST /api/selectFreelancer` (client selects freelancer)

Also included:
- `POST /api/dispute` (store dispute metadata)
- `GET /api/applications/:jobId` (for dashboard)
- `PATCH /api/jobs/:id/status` (sync UI state)

MongoDB collections used:
- `jobs`
- `applications`
- `disputes`

## 4) Frontend React App

Folder: `frontend`

### Setup

```bash
cd frontend
npm install
cp .env.example .env
```

PowerShell alternative:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set:

```env
VITE_BACKEND_URL=http://localhost:5000/api
VITE_ESCROW_ADDRESS=PASTE_DEPLOYED_CONTRACT_ADDRESS
```

### Start frontend

```bash
npm run dev
```

Open: `http://localhost:5173`

Pages:
- Home (job list)
- Create Job
- Apply Job
- Dashboard

Buttons implemented:
- Connect Wallet
- Create Job
- Apply
- Deposit Funds
- Submit Work
- Approve Work
- Raise Dispute
- Vote on Dispute

## 5) MetaMask Connection (Local Hardhat)

1. Open MetaMask.
2. Add network manually:
   - Network Name: `Hardhat Local`
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Currency Symbol: `ETH`
3. Import test accounts from Hardhat node terminal (it prints private keys).
4. Use different accounts for demo roles:
   - Account A: Client
   - Account B: Freelancer
   - Account C/D/E: Jurors

## 6) Run Full Project Locally

Open 4 terminals:

1. Root terminal:

```bash
cd <project-root>
npm run node
```

2. Root terminal (new):

```bash
cd <project-root>
npm run deploy
```

3. Backend terminal:

```bash
cd <project-root>/backend
npm run dev
```

4. Frontend terminal:

```bash
cd <project-root>/frontend
npm run dev
```

## 7) Demo Steps for Evaluation

### Happy Path (No dispute)

1. Connect MetaMask as **Client**.
2. Go to **Create Job** and create job in DB.
3. Switch MetaMask to **Freelancer**.
4. Go to **Apply Job** and apply.
5. Switch to **Client**.
6. Go to **Dashboard**:
   - select job
   - click **Select Freelancer** (this also creates on-chain job)
   - click **Deposit Funds** (escrow lock)
7. Switch to **Freelancer**.
8. In **Dashboard**, click **Submit Work**.
9. Switch to **Client**.
10. Click **Approve Work** (auto calls release flow in UI).
11. Verify status becomes `completed` and freelancer receives ETH.

### Dispute Path (DAO simplified)

1. Follow steps until funds are deposited (and optionally work submitted).
2. Client or freelancer clicks **Raise Dispute**.
3. Contract assigns jurors automatically.
4. Switch MetaMask to juror accounts one by one.
5. Each juror clicks **Vote on Dispute**:
   - `1` => pay freelancer
   - `2` => refund client
6. When majority is reached, contract resolves automatically.
7. Check final job status:
   - `completed` (freelancer paid) OR
   - `refunded` (client refunded)

## Notes for College Demo

- This project is intentionally simple for evaluation.
- No IPFS is used (as requested).
- DAO voting is predefined juror based (3-of-5 style simplified model).
- Security hardening and production optimizations are intentionally out of scope.
