// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract Escrow {
    enum JobStatus {
        None,
        Created,
        Funded,
        WorkSubmitted,
        Approved,
        Disputed,
        Completed,
        Refunded
    }

    struct Job {
        address client;
        address freelancer;
        uint256 amount;
        JobStatus status;
        string workProof;
        bool fundsDeposited;
    }

    struct Dispute {
        bool exists;
        bool resolved;
        uint256 payFreelancerVotes;
        uint256 refundClientVotes;
        uint256 totalVotes;
        address[] jurors;
        mapping(address => bool) hasVoted;
    }

    uint256 public jobCount;
    mapping(uint256 => Job) public jobs;
    mapping(uint256 => Dispute) private disputes;

    address[] public jurorPool;
    uint256 public jurorsPerDispute;
    uint256 private jurorCursor;

    event JobCreated(uint256 indexed jobId, address indexed client, address indexed freelancer, uint256 amount);
    event FundsDeposited(uint256 indexed jobId, address indexed client, uint256 amount);
    event WorkSubmitted(uint256 indexed jobId, address indexed freelancer, string workProof);
    event WorkApproved(uint256 indexed jobId, address indexed client);
    event PaymentReleased(uint256 indexed jobId, address indexed freelancer, uint256 amount);
    event DisputeRaised(uint256 indexed jobId, address indexed raisedBy);
    event JurorVoted(uint256 indexed jobId, address indexed juror, uint8 vote);
    event DisputeResolved(uint256 indexed jobId, uint8 decision);

    modifier onlyClient(uint256 jobId) {
        require(msg.sender == jobs[jobId].client, "Only client can call this");
        _;
    }

    modifier onlyFreelancer(uint256 jobId) {
        require(msg.sender == jobs[jobId].freelancer, "Only freelancer can call this");
        _;
    }

    constructor(address[] memory _jurorPool, uint256 _jurorsPerDispute) {
        require(_jurorPool.length >= 3, "Need at least 3 jurors");
        require(_jurorsPerDispute >= 3 && _jurorsPerDispute <= 5, "Jurors must be between 3 and 5");
        require(_jurorPool.length >= _jurorsPerDispute, "Juror pool too small");

        jurorPool = _jurorPool;
        jurorsPerDispute = _jurorsPerDispute;
    }

    function createJob(address freelancer, uint256 amount) external returns (uint256) {
        require(freelancer != address(0), "Invalid freelancer address");
        require(amount > 0, "Amount must be greater than 0");

        jobCount++;
        jobs[jobCount] = Job({
            client: msg.sender,
            freelancer: freelancer,
            amount: amount,
            status: JobStatus.Created,
            workProof: "",
            fundsDeposited: false
        });

        emit JobCreated(jobCount, msg.sender, freelancer, amount);
        return jobCount;
    }

    function depositFunds(uint256 jobId) external payable onlyClient(jobId) {
        Job storage job = jobs[jobId];
        require(job.status == JobStatus.Created, "Job not in created state");
        require(!job.fundsDeposited, "Funds already deposited");
        require(msg.value == job.amount, "Incorrect ETH amount");

        job.fundsDeposited = true;
        job.status = JobStatus.Funded;

        emit FundsDeposited(jobId, msg.sender, msg.value);
    }

    function submitWork(uint256 jobId, string calldata workProof) external onlyFreelancer(jobId) {
        Job storage job = jobs[jobId];
        require(job.status == JobStatus.Funded, "Job must be funded first");
        require(bytes(workProof).length > 0, "Work proof is required");

        job.workProof = workProof;
        job.status = JobStatus.WorkSubmitted;

        emit WorkSubmitted(jobId, msg.sender, workProof);
    }

    function approveWork(uint256 jobId) external onlyClient(jobId) {
        Job storage job = jobs[jobId];
        require(job.status == JobStatus.WorkSubmitted, "Work not submitted yet");

        job.status = JobStatus.Approved;

        emit WorkApproved(jobId, msg.sender);
    }

    function releasePayment(uint256 jobId) external {
        Job storage job = jobs[jobId];
        require(job.status == JobStatus.Approved, "Work not approved");

        job.status = JobStatus.Completed;
        uint256 amount = job.amount;

        (bool sent, ) = payable(job.freelancer).call{value: amount}("");
        require(sent, "Payment transfer failed");

        emit PaymentReleased(jobId, job.freelancer, amount);
    }

    function raiseDispute(uint256 jobId) external {
        Job storage job = jobs[jobId];
        require(msg.sender == job.client || msg.sender == job.freelancer, "Only client/freelancer");
        require(
            job.status == JobStatus.Funded ||
                job.status == JobStatus.WorkSubmitted ||
                job.status == JobStatus.Approved,
            "Dispute not allowed in current state"
        );
        require(!disputes[jobId].exists, "Dispute already exists");

        Dispute storage d = disputes[jobId];
        d.exists = true;
        d.resolved = false;

        for (uint256 i = 0; i < jurorsPerDispute; i++) {
            address juror = jurorPool[(jurorCursor + i) % jurorPool.length];
            d.jurors.push(juror);
        }
        jurorCursor = (jurorCursor + jurorsPerDispute) % jurorPool.length;

        job.status = JobStatus.Disputed;
        emit DisputeRaised(jobId, msg.sender);
    }

    function voteOnDispute(uint256 jobId, uint8 vote) external {
        require(vote == 1 || vote == 2, "Vote must be 1 or 2");
        Dispute storage d = disputes[jobId];
        require(d.exists, "No dispute for this job");
        require(!d.resolved, "Dispute already resolved");
        require(_isAssignedJuror(jobId, msg.sender), "Not assigned juror");
        require(!d.hasVoted[msg.sender], "Juror already voted");

        d.hasVoted[msg.sender] = true;
        d.totalVotes++;

        if (vote == 1) {
            d.payFreelancerVotes++;
        } else {
            d.refundClientVotes++;
        }

        emit JurorVoted(jobId, msg.sender, vote);
        _tryResolveDispute(jobId);
    }

    function getDisputeJurors(uint256 jobId) external view returns (address[] memory) {
        return disputes[jobId].jurors;
    }

    function getDisputeVotes(uint256 jobId) external view returns (uint256 payVotes, uint256 refundVotes, uint256 totalVotes, bool resolved) {
        Dispute storage d = disputes[jobId];
        return (d.payFreelancerVotes, d.refundClientVotes, d.totalVotes, d.resolved);
    }

    function _isAssignedJuror(uint256 jobId, address account) internal view returns (bool) {
        Dispute storage d = disputes[jobId];
        for (uint256 i = 0; i < d.jurors.length; i++) {
            if (d.jurors[i] == account) {
                return true;
            }
        }
        return false;
    }

    function _tryResolveDispute(uint256 jobId) internal {
        Dispute storage d = disputes[jobId];
        Job storage job = jobs[jobId];

        uint256 majority = (d.jurors.length / 2) + 1;

        if (d.payFreelancerVotes >= majority) {
            d.resolved = true;
            job.status = JobStatus.Completed;

            uint256 amount = job.amount;
            (bool sentToFreelancer, ) = payable(job.freelancer).call{value: amount}("");
            require(sentToFreelancer, "Transfer to freelancer failed");

            emit DisputeResolved(jobId, 1);
            emit PaymentReleased(jobId, job.freelancer, amount);
            return;
        }

        if (d.refundClientVotes >= majority) {
            d.resolved = true;
            job.status = JobStatus.Refunded;

            uint256 amount = job.amount;
            (bool sentToClient, ) = payable(job.client).call{value: amount}("");
            require(sentToClient, "Refund transfer failed");

            emit DisputeResolved(jobId, 2);
            return;
        }

        // Safety fallback for demo if all votes are cast and no early majority branch triggered.
        if (d.totalVotes == d.jurors.length) {
            d.resolved = true;
            job.status = JobStatus.Refunded;

            uint256 amount = job.amount;
            (bool sentToClient, ) = payable(job.client).call{value: amount}("");
            require(sentToClient, "Refund transfer failed");

            emit DisputeResolved(jobId, 2);
        }
    }
}
