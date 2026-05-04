const hre = require("hardhat");

async function main() {
  const [deployer, juror1, juror2, juror3, juror4, juror5] = await hre.ethers.getSigners();

  const jurors = [
    juror1.address,
    juror2.address,
    juror3.address,
    juror4.address,
    juror5.address
  ];

  const Escrow = await hre.ethers.getContractFactory("Escrow");
  const escrow = await Escrow.deploy(jurors, 3);
  await escrow.waitForDeployment();

  const contractAddress = await escrow.getAddress();
  console.log("Escrow deployed by:", deployer.address);
  console.log("Escrow contract address:", contractAddress);
  console.log("Jurors:", jurors);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
