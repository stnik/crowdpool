// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title CrowdPool — On-chain crowdfunding campaigns
contract CrowdPool {
    enum Status { Active, Funded, Failed, Withdrawn }

    struct Campaign {
        address creator;
        string title;
        string description;
        uint256 goal;
        uint256 raised;
        uint256 deadline;
        Status status;
        uint256 createdAt;
    }

    Campaign[] public campaigns;
    mapping(uint256 => mapping(address => uint256)) public contributions;
    mapping(address => uint256[]) public myCampaigns;
    uint256 public totalCampaigns;

    event CampaignCreated(uint256 indexed id, address creator, uint256 goal, uint256 deadline);
    event Funded(uint256 indexed id, address backer, uint256 amount);
    event Withdrawn(uint256 indexed id, address creator, uint256 amount);
    event Refunded(uint256 indexed id, address backer, uint256 amount);

    function create(
        string calldata title,
        string calldata description,
        uint256 goal,
        uint256 durationDays
    ) external returns (uint256) {
        require(bytes(title).length > 0, "No title");
        require(goal > 0, "Goal > 0");
        require(durationDays >= 1 && durationDays <= 90, "1-90 days");
        uint256 id = campaigns.length;
        campaigns.push(Campaign(
            msg.sender, title, description, goal, 0,
            block.timestamp + durationDays * 1 days, Status.Active, block.timestamp
        ));
        myCampaigns[msg.sender].push(id);
        totalCampaigns++;
        emit CampaignCreated(id, msg.sender, goal, block.timestamp + durationDays * 1 days);
        return id;
    }

    function fund(uint256 id) external payable {
        Campaign storage c = campaigns[id];
        require(c.status == Status.Active, "Not active");
        require(block.timestamp <= c.deadline, "Deadline passed");
        require(msg.value > 0, "Need USDC");
        c.raised += msg.value;
        contributions[id][msg.sender] += msg.value;
        if (c.raised >= c.goal) c.status = Status.Funded;
        emit Funded(id, msg.sender, msg.value);
    }

    function withdraw(uint256 id) external {
        Campaign storage c = campaigns[id];
        require(c.creator == msg.sender, "Not creator");
        require(c.status == Status.Funded, "Not funded");
        c.status = Status.Withdrawn;
        (bool ok,) = msg.sender.call{value: c.raised}("");
        require(ok, "Transfer failed");
        emit Withdrawn(id, msg.sender, c.raised);
    }

    function refund(uint256 id) external {
        Campaign storage c = campaigns[id];
        require(block.timestamp > c.deadline && c.raised < c.goal, "Not refundable");
        if (c.status == Status.Active) c.status = Status.Failed;
        uint256 amt = contributions[id][msg.sender];
        require(amt > 0, "No contribution");
        contributions[id][msg.sender] = 0;
        (bool ok,) = msg.sender.call{value: amt}("");
        require(ok, "Transfer failed");
        emit Refunded(id, msg.sender, amt);
    }

    function getAll(uint256 count) external view returns (
        address[] memory creators, string[] memory titles, uint256[] memory goals,
        uint256[] memory raised, uint256[] memory deadlines, uint8[] memory statuses
    ) {
        uint256 len = campaigns.length;
        uint256 n = count > len ? len : count;
        creators = new address[](n);
        titles = new string[](n);
        goals = new uint256[](n);
        raised = new uint256[](n);
        deadlines = new uint256[](n);
        statuses = new uint8[](n);
        for (uint256 i = 0; i < n; i++) {
            Campaign storage c = campaigns[len - 1 - i];
            creators[i] = c.creator; titles[i] = c.title; goals[i] = c.goal;
            raised[i] = c.raised; deadlines[i] = c.deadline; statuses[i] = uint8(c.status);
        }
    }

    function total() external view returns (uint256) { return campaigns.length; }
    function myContribution(uint256 id) external view returns (uint256) { return contributions[id][msg.sender]; }
}
