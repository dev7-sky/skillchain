const hre = require("hardhat");

function toEth(value) {
  return hre.ethers.formatEther(value);
}

async function runHappyPath(escrow, client, freelancer) {
  const amount = hre.ethers.parseEther("1.0");

  console.log("\n=== Happy Path Test ===");
  const createTx = await escrow.connect(client).createJob(freelancer.address, amount);
  await createTx.wait();

  const jobId = Number(await escrow.jobCount());
  console.log(`Created job #${jobId}`);

  await (await escrow.connect(client).depositFunds(jobId, { value: amount })).wait();
  console.log("Funds deposited");

  await (await escrow.connect(freelancer).submitWork(jobId, "Demo work proof")).wait();
  console.log("Work submitted");

  await (await escrow.connect(client).approveWork(jobId)).wait();
  console.log("Work approved");

  await (await escrow.releasePayment(jobId)).wait();
  console.log("Payment released");

  const job = await escrow.jobs(jobId);
  const contractBalance = await hre.ethers.provider.getBalance(await escrow.getAddress());

  if (Number(job.status) !== 6) {
    throw new Error(`Expected Completed status (6), got ${job.status}`);
  }
  if (contractBalance !== 0n) {
    throw new Error(`Expected zero contract balance, got ${toEth(contractBalance)} ETH`);
  }

  console.log("Happy path passed");
}

async function runDisputePathPayFreelancer(escrow, client, freelancer, juror1, juror2, juror3) {
  const amount = hre.ethers.parseEther("0.75");

  console.log("\n=== Dispute Path Test (Majority Pay Freelancer) ===");
  await (await escrow.connect(client).createJob(freelancer.address, amount)).wait();
  const jobId = Number(await escrow.jobCount());
  console.log(`Created job #${jobId}`);

  await (await escrow.connect(client).depositFunds(jobId, { value: amount })).wait();
  console.log("Funds deposited");

  await (await escrow.connect(freelancer).raiseDispute(jobId)).wait();
  console.log("Dispute raised");

  const jurors = await escrow.getDisputeJurors(jobId);
  console.log("Assigned jurors:", jurors);

  await (await escrow.connect(juror1).voteOnDispute(jobId, 1)).wait();
  await (await escrow.connect(juror2).voteOnDispute(jobId, 2)).wait();
  await (await escrow.connect(juror3).voteOnDispute(jobId, 1)).wait();
  console.log("Juror votes submitted (1, 2, 1)");

  const [payVotes, refundVotes, totalVotes, resolved] = await escrow.getDisputeVotes(jobId);
  const job = await escrow.jobs(jobId);
  const contractBalance = await hre.ethers.provider.getBalance(await escrow.getAddress());

  if (!resolved) {
    throw new Error("Dispute expected to be resolved");
  }
  if (Number(payVotes) !== 2 || Number(refundVotes) !== 1 || Number(totalVotes) !== 3) {
    throw new Error("Unexpected vote counts in dispute path");
  }
  if (Number(job.status) !== 6) {
    throw new Error(`Expected Completed status (6), got ${job.status}`);
  }
  if (contractBalance !== 0n) {
    throw new Error(`Expected zero contract balance, got ${toEth(contractBalance)} ETH`);
  }

  console.log("Dispute pay-freelancer path passed");
}

async function main() {
  const [deployer, client, freelancer, juror1, juror2, juror3, juror4, juror5] = await hre.ethers.getSigners();

  console.log("Starting smoke test with deployer:", deployer.address);

  const jurors = [juror1.address, juror2.address, juror3.address, juror4.address, juror5.address];
  const Escrow = await hre.ethers.getContractFactory("Escrow");
  const escrow = await Escrow.deploy(jurors, 3);
  await escrow.waitForDeployment();

  console.log("Escrow deployed at:", await escrow.getAddress());
  console.log("Client:", client.address);
  console.log("Freelancer:", freelancer.address);

  await runHappyPath(escrow, client, freelancer);
  await runDisputePathPayFreelancer(escrow, client, freelancer, juror1, juror2, juror3);

  console.log("\nAll smoke tests passed successfully.");
}

main().catch((error) => {
  console.error("Smoke test failed:", error);
  process.exitCode = 1;
});
