import { BrowserProvider, Contract, JsonRpcProvider, parseEther, formatEther } from "ethers";
import escrowAbi from "../abi/EscrowAbi.json";

const escrowAddress = import.meta.env.VITE_ESCROW_ADDRESS;

export async function connectWallet() {
  if (!window.ethereum) throw new Error("MetaMask not found");
  const provider = new BrowserProvider(window.ethereum);
  const accounts = await provider.send("eth_requestAccounts", []);
  try {
    localStorage.setItem("walletMode", "metamask");
  } catch {}
  return accounts[0];
}

export function shortenAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export async function getEscrowContract() {
  if (!escrowAddress || escrowAddress.includes("PASTE")) {
    throw new Error("Set VITE_ESCROW_ADDRESS in frontend .env");
  }

  // If the user connected via demo private key, prefer that signer even if MetaMask exists.
  // This avoids MetaMask permission/onboarding popups during local demo.
  const demoPk = sessionStorage.getItem("DEMO_PRIVATE_KEY");
  if (demoPk) {
    const rpc = "http://127.0.0.1:8545";
    const provider = new JsonRpcProvider(rpc);
    const code = await provider.getCode(escrowAddress);
    if (!code || code === "0x") {
      throw new Error(
        `No contract deployed at VITE_ESCROW_ADDRESS (${escrowAddress}) on ${rpc}. Re-run \"npm run deploy\" and update frontend/.env.`
      );
    }
    const { Wallet } = await import("ethers");
    const wallet = new Wallet(demoPk, provider);
    const contract = new Contract(escrowAddress, escrowAbi, wallet);
    return { contract, signer: wallet, provider };
  }

  // Preferred flow: use MetaMask as signer. Ensure MetaMask is connected to local Hardhat node.
  if (window.ethereum) {
    // MetaMask returns chainId as hex string, e.g. 0x7a69 for 31337
    const chainId = await window.ethereum.request({ method: "eth_chainId" });
    const hardhatHex = "0x7a69"; // 31337 in hex
    const ganacheHex = "0x539"; // 1337 in hex (common for Ganache)

    if (chainId !== hardhatHex && chainId !== ganacheHex) {
      throw new Error(
        `MetaMask is connected to chain ${chainId}. Switch MetaMask to your local network (RPC: http://127.0.0.1:8545, Chain ID: 31337 or 1337)`
      );
    }

    const provider = new BrowserProvider(window.ethereum);
    const code = await provider.getCode(escrowAddress);
    if (!code || code === "0x") {
      throw new Error(
        `No contract deployed at VITE_ESCROW_ADDRESS (${escrowAddress}) on the currently-selected wallet network. Re-run \"npm run deploy\" and update frontend/.env.`
      );
    }
    const signer = await provider.getSigner();
    const contract = new Contract(escrowAddress, escrowAbi, signer);
    return { contract, signer, provider };
  }

  // Fallback: no MetaMask detected — create a JsonRpcProvider connected to localhost.
  // If a demo private key is stored in sessionStorage, attach a signer for transactions.
  const rpc = "http://127.0.0.1:8545";
  const fallbackProvider = new JsonRpcProvider(rpc);

  const code = await fallbackProvider.getCode(escrowAddress);
  if (!code || code === "0x") {
    throw new Error(
      `No contract deployed at VITE_ESCROW_ADDRESS (${escrowAddress}) on ${rpc}. Re-run \"npm run deploy\" and update frontend/.env.`
    );
  }

  const contract = new Contract(escrowAddress, escrowAbi, fallbackProvider);
  return { contract, provider: fallbackProvider };
}

export async function connectWithPrivateKey(privateKey) {
  if (!privateKey || !privateKey.startsWith("0x")) {
    throw new Error("Private key must start with 0x and be valid");
  }
  // store only for the session (cleared on tab close)
  sessionStorage.setItem("DEMO_PRIVATE_KEY", privateKey);
  try {
    localStorage.setItem("walletMode", "privateKey");
  } catch {}
  // return the address
  const rpc = "http://127.0.0.1:8545";
  const provider = new JsonRpcProvider(rpc);
  const { Wallet } = await import("ethers");
  const wallet = new Wallet(privateKey, provider);
  return wallet.address;
}

export function disconnectWallet() {
  // remove any stored demo private key and notify UI
  sessionStorage.removeItem("DEMO_PRIVATE_KEY");
  if (window && window.localStorage) {
    window.localStorage.removeItem("walletAddress");
    window.localStorage.removeItem("walletMode");
  }
  try {
    window.dispatchEvent(new Event("walletChanged"));
  } catch (e) {
    // ignore
  }
}

export async function createOnChainJob(freelancerAddress, amountEth) {
  const { contract, signer } = await getEscrowContract();
  if (!signer) throw new Error("No signer available. Connect MetaMask or use Connect with Private Key.");
  const weiAmount = parseEther(String(amountEth));

  // Most reliable: `createJob` returns the jobId. Use a static call to predict it before sending the tx.
  // This avoids depending on event parsing or extra ABI entries like `jobCount`.
  let predictedJobId = null;
  try {
    if (contract.createJob?.staticCall) {
      predictedJobId = Number(await contract.createJob.staticCall(freelancerAddress, weiAmount));
    }
  } catch {
    predictedJobId = null;
  }

  const tx = await contract.createJob(freelancerAddress, weiAmount);
  const receipt = await tx.wait();

  let jobId = null;
  try {
    const contractAddress = (contract.target || (await contract.getAddress?.()) || "").toLowerCase();
    const event = receipt.logs
      .filter((log) => !contractAddress || String(log.address || "").toLowerCase() === contractAddress)
      .map((log) => {
        try {
          return contract.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((parsed) => parsed && parsed.name === "JobCreated");

    if (event) {
      jobId = Number(event.args.jobId);
    }
  } catch {
    // ignore and fallback
  }

  // Fallback for demo reliability: prefer predicted return value.
  if (jobId === null) jobId = predictedJobId;

  // Last resort: if ABI includes jobCount this may work; otherwise it will be ignored.
  if (jobId === null) {
    try {
      jobId = Number(await contract.jobCount());
    } catch {
      jobId = null;
    }
  }

  if (jobId === null || Number.isNaN(jobId)) {
    throw new Error("Transaction mined but failed to determine on-chain job id. Check escrow address/ABI.");
  }

  return { txHash: tx.hash, contractJobId: jobId };
}

export async function depositFunds(contractJobId, amountEth) {
  const { contract, signer } = await getEscrowContract();
  if (!signer) throw new Error("No signer available. Connect MetaMask or use Connect with Private Key.");  const tx = await contract.depositFunds(contractJobId, {

    value: parseEther(String(amountEth))
  });
  await tx.wait();
  return tx.hash;
}

export async function submitWork(contractJobId, workProof) {
  const { contract, signer } = await getEscrowContract();
  if (!signer) throw new Error("No signer available. Connect MetaMask or use Connect with Private Key.");
  const tx = await contract.submitWork(contractJobId, workProof);
  if (!tx) throw new Error("Transaction failed to create. Check wallet approval.");
  await tx.wait();
  return tx.hash;
}

export async function approveWork(contractJobId) {
  const { contract, signer } = await getEscrowContract();
  if (!signer) throw new Error("No signer available. Connect MetaMask or use Connect with Private Key.");
  const tx = await contract.approveWork(contractJobId);
  if (!tx) throw new Error("Transaction failed to create. Check wallet approval.");
  await tx.wait();
  return tx.hash;
}

export async function releasePayment(contractJobId) {
  const { contract, signer } = await getEscrowContract();
  if (!signer) throw new Error("No signer available. Connect MetaMask or use Connect with Private Key.");
  const tx = await contract.releasePayment(contractJobId);
  if (!tx) throw new Error("Transaction failed to create. Check wallet approval.");
  await tx.wait();
  return tx.hash;
}

export async function raiseDispute(contractJobId) {
  const { contract, signer } = await getEscrowContract();
  if (!signer) throw new Error("No signer available. Connect MetaMask or use Connect with Private Key.");
  const tx = await contract.raiseDispute(contractJobId);
  if (!tx) throw new Error("Transaction failed to create. Check wallet approval.");
  await tx.wait();
  const jurors = await contract.getDisputeJurors(contractJobId);
  return { txHash: tx.hash, jurors };
}

export async function voteOnDispute(contractJobId, vote) {
  const { contract, signer } = await getEscrowContract();
  if (!signer) throw new Error("No signer available. Connect MetaMask or use Connect with Private Key.");
  const tx = await contract.voteOnDispute(contractJobId, vote);
  if (!tx) throw new Error("Transaction failed to create. Check wallet approval.");
  await tx.wait();
  return tx.hash;
}

export async function getDisputeVotes(contractJobId) {
  const { contract } = await getEscrowContract();
  const [payVotes, refundVotes, totalVotes, resolved] = await contract.getDisputeVotes(contractJobId);
  return {
    payVotes: Number(payVotes),
    refundVotes: Number(refundVotes),
    totalVotes: Number(totalVotes),
    resolved
  };
}

export { parseEther, formatEther };
