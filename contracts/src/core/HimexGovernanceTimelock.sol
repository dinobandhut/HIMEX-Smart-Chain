// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexGovernanceTimelock
 * @notice Standalone multi-member on-chain governance & timelock controller for HIMEX Smart Chain.
 *         Runs natively on unmodified go-ethereum (Cancun EVM) with zero single-owner backdoors.
 *         Once ownership of core contracts (e.g. HimexEmissionVault300Y_3Pool,
 *         HimexPublicValidatorRegistry) is transferred to this contract, all privileged changes
 *         require a quorum-approved vote AND a mandatory timelock delay before execution.
 */
contract HimexGovernanceTimelock {
    uint256 public constant MIN_VOTING_PERIOD = 1 hours;
    uint256 public constant MAX_VOTING_PERIOD = 30 days;
    uint256 public constant MIN_TIMELOCK_DELAY = 1 hours;
    uint256 public constant MAX_TIMELOCK_DELAY = 30 days;
    uint256 public constant GRACE_PERIOD = 14 days;
    uint256 public constant MAX_MEMBERS = 64;

    enum ProposalState {
        Active,
        Defeated,
        Succeeded,
        Queued,
        Executed,
        Canceled,
        Expired
    }

    struct Proposal {
        uint256 id;
        address proposer;
        address target;
        uint256 value;
        bytes data;
        string description;
        uint256 createdAt;
        uint256 votingEndsAt;
        uint256 eta;
        uint256 forVotes;
        uint256 againstVotes;
        bool executed;
        bool canceled;
    }

    mapping(address => bool) public isMember;
    address[] private _members;
    uint256 public quorum;
    uint256 public votingPeriod;
    uint256 public timelockDelay;
    uint256 public proposalCount;

    mapping(uint256 => Proposal) private _proposals;
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    uint256 private _locked;

    event MemberAdded(address indexed member);
    event MemberRemoved(address indexed member);
    event QuorumUpdated(uint256 oldQuorum, uint256 newQuorum);
    event VotingPeriodUpdated(uint256 oldPeriod, uint256 newPeriod);
    event TimelockDelayUpdated(uint256 oldDelay, uint256 newDelay);
    event ProposalCreated(
        uint256 indexed id,
        address indexed proposer,
        address indexed target,
        uint256 value,
        uint256 votingEndsAt,
        string description
    );
    event VoteCast(uint256 indexed id, address indexed voter, bool support);
    event ProposalQueued(uint256 indexed id, uint256 eta);
    event ProposalExecuted(uint256 indexed id, address indexed target, uint256 value);
    event ProposalCanceled(uint256 indexed id);

    error NotMember();
    error NotSelf();
    error ReentrantCall();
    error InvalidMember();
    error DuplicateMember();
    error MemberLimitReached();
    error InvalidQuorum();
    error InvalidDuration();
    error InvalidTarget();
    error InvalidProposal();
    error AlreadyVoted();
    error VotingClosed();
    error InvalidState();
    error NotAuthorizedToCancel();
    error TimelockNotReady();
    error ProposalExpiredError();
    error ExecutionFailed();
    error InsufficientBalance();

    modifier onlyMember() {
        if (!isMember[msg.sender]) revert NotMember();
        _;
    }

    modifier onlySelf() {
        if (msg.sender != address(this)) revert NotSelf();
        _;
    }

    modifier nonReentrant() {
        if (_locked == 1) revert ReentrantCall();
        _locked = 1;
        _;
        _locked = 0;
    }

    constructor(
        address[] memory initialMembers,
        uint256 initialQuorum,
        uint256 initialVotingPeriod,
        uint256 initialTimelockDelay
    ) {
        if (initialMembers.length == 0 || initialMembers.length > MAX_MEMBERS) {
            revert InvalidMember();
        }
        if (initialQuorum == 0 || initialQuorum > initialMembers.length) {
            revert InvalidQuorum();
        }
        if (initialVotingPeriod < MIN_VOTING_PERIOD || initialVotingPeriod > MAX_VOTING_PERIOD) {
            revert InvalidDuration();
        }
        if (initialTimelockDelay < MIN_TIMELOCK_DELAY || initialTimelockDelay > MAX_TIMELOCK_DELAY) {
            revert InvalidDuration();
        }

        for (uint256 i = 0; i < initialMembers.length; i++) {
            address m = initialMembers[i];
            if (m == address(0)) revert InvalidMember();
            if (isMember[m]) revert DuplicateMember();
            isMember[m] = true;
            _members.push(m);
            emit MemberAdded(m);
        }

        quorum = initialQuorum;
        votingPeriod = initialVotingPeriod;
        timelockDelay = initialTimelockDelay;
    }

    receive() external payable {}

    function memberCount() external view returns (uint256) {
        return _members.length;
    }

    function getMembers() external view returns (address[] memory) {
        return _members;
    }

    function getProposal(uint256 id) external view returns (Proposal memory) {
        if (id == 0 || id > proposalCount) revert InvalidProposal();
        return _proposals[id];
    }

    function state(uint256 id) public view returns (ProposalState) {
        if (id == 0 || id > proposalCount) revert InvalidProposal();
        Proposal storage p = _proposals[id];

        if (p.canceled) return ProposalState.Canceled;
        if (p.executed) return ProposalState.Executed;
        if (block.timestamp <= p.votingEndsAt) return ProposalState.Active;
        if (p.forVotes < quorum || p.forVotes <= p.againstVotes) return ProposalState.Defeated;
        if (p.eta == 0) return ProposalState.Succeeded;
        if (block.timestamp > p.eta + GRACE_PERIOD) return ProposalState.Expired;
        return ProposalState.Queued;
    }

    function propose(
        address target,
        uint256 value,
        bytes calldata data,
        string calldata description
    ) external onlyMember returns (uint256 id) {
        if (target == address(0)) revert InvalidTarget();

        id = ++proposalCount;
        uint256 endsAt = block.timestamp + votingPeriod;

        _proposals[id] = Proposal({
            id: id,
            proposer: msg.sender,
            target: target,
            value: value,
            data: data,
            description: description,
            createdAt: block.timestamp,
            votingEndsAt: endsAt,
            eta: 0,
            forVotes: 0,
            againstVotes: 0,
            executed: false,
            canceled: false
        });

        emit ProposalCreated(id, msg.sender, target, value, endsAt, description);
    }

    function castVote(uint256 id, bool support) external onlyMember {
        if (state(id) != ProposalState.Active) revert VotingClosed();
        if (hasVoted[id][msg.sender]) revert AlreadyVoted();

        hasVoted[id][msg.sender] = true;
        Proposal storage p = _proposals[id];
        if (support) {
            p.forVotes += 1;
        } else {
            p.againstVotes += 1;
        }

        emit VoteCast(id, msg.sender, support);
    }

    function queue(uint256 id) external {
        if (state(id) != ProposalState.Succeeded) revert InvalidState();
        Proposal storage p = _proposals[id];
        uint256 eta = block.timestamp + timelockDelay;
        p.eta = eta;
        emit ProposalQueued(id, eta);
    }

    function execute(uint256 id) external onlyMember nonReentrant returns (bytes memory) {
        ProposalState st = state(id);
        if (st == ProposalState.Expired) revert ProposalExpiredError();
        if (st != ProposalState.Queued) revert InvalidState();

        Proposal storage p = _proposals[id];
        if (block.timestamp < p.eta) revert TimelockNotReady();
        if (address(this).balance < p.value) revert InsufficientBalance();

        // Checks-effects-interactions: mark executed before external call
        p.executed = true;

        (bool ok, bytes memory ret) = p.target.call{value: p.value}(p.data);
        if (!ok) revert ExecutionFailed();

        emit ProposalExecuted(id, p.target, p.value);
        return ret;
    }

    function cancel(uint256 id) external {
        ProposalState st = state(id);
        if (st == ProposalState.Executed || st == ProposalState.Canceled) revert InvalidState();

        Proposal storage p = _proposals[id];
        if (msg.sender == address(this)) {
            // Self-governance may cancel any non-executed proposal
        } else if (msg.sender == p.proposer && st == ProposalState.Active) {
            // Original proposer may cancel only while voting is still open
        } else {
            revert NotAuthorizedToCancel();
        }

        p.canceled = true;
        emit ProposalCanceled(id);
    }

    // ---- Self-governance parameter updates (callable strictly via executed proposal) ----

    function addMember(address newMember) external onlySelf {
        if (newMember == address(0)) revert InvalidMember();
        if (isMember[newMember]) revert DuplicateMember();
        if (_members.length >= MAX_MEMBERS) revert MemberLimitReached();

        isMember[newMember] = true;
        _members.push(newMember);
        emit MemberAdded(newMember);
    }

    function removeMember(address member) external onlySelf {
        if (!isMember[member]) revert InvalidMember();
        uint256 len = _members.length;
        if (len <= 1 || len - 1 < quorum) revert InvalidQuorum();

        isMember[member] = false;
        for (uint256 i = 0; i < len; i++) {
            if (_members[i] == member) {
                _members[i] = _members[len - 1];
                _members.pop();
                break;
            }
        }
        emit MemberRemoved(member);
    }

    function setQuorum(uint256 newQuorum) external onlySelf {
        if (newQuorum == 0 || newQuorum > _members.length) revert InvalidQuorum();
        uint256 old = quorum;
        quorum = newQuorum;
        emit QuorumUpdated(old, newQuorum);
    }

    function setVotingPeriod(uint256 newVotingPeriod) external onlySelf {
        if (newVotingPeriod < MIN_VOTING_PERIOD || newVotingPeriod > MAX_VOTING_PERIOD) {
            revert InvalidDuration();
        }
        uint256 old = votingPeriod;
        votingPeriod = newVotingPeriod;
        emit VotingPeriodUpdated(old, newVotingPeriod);
    }

    function setTimelockDelay(uint256 newTimelockDelay) external onlySelf {
        if (newTimelockDelay < MIN_TIMELOCK_DELAY || newTimelockDelay > MAX_TIMELOCK_DELAY) {
            revert InvalidDuration();
        }
        uint256 old = timelockDelay;
        timelockDelay = newTimelockDelay;
        emit TimelockDelayUpdated(old, newTimelockDelay);
    }
}
