// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title 溯源认证存证合约（简化版）
 * @notice 与后端哈希链逻辑等价的最小链上实现：
 *         - 企业登记产品、上报溯源环节（存 payloadHash 摘要）
 *         - 认证机构签发 / 撤销证书（存证书指纹 certHash）
 *         - 任何人可读取记录并校验指纹是否一致
 *
 * 说明：后端默认使用本地 SHA-256 哈希链演示；把本合约部署到 EVM 链后，
 *      可将后端的 commitBlock 替换为对应合约调用，业务字段与哈希计算口径保持一致。
 */
contract TraceCertification {
    enum Role {
        None,
        Enterprise,
        Issuer,
        Admin
    }

    struct Product {
        uint256 id;
        string code;
        string name;
        string origin;
        string enterprise;
        uint256 createdAt;
        bool exists;
    }

    struct TraceEvent {
        uint256 productId;
        string eventType;
        string payloadHash;
        uint256 occurredAt;
        address submitter;
    }

    struct Certificate {
        uint256 id;
        string certNo;
        string productCode;
        string certHash;
        uint256 validFrom;
        uint256 validTo;
        bool revoked;
        bool exists;
    }

    address public admin;
    uint256 public productCount;
    uint256 public certCount;

    mapping(address => Role) public roles;
    mapping(uint256 => Product) private products;
    mapping(bytes32 => uint256) private productIdByCode;
    mapping(uint256 => TraceEvent[]) private eventsOf;
    mapping(uint256 => Certificate) private certs;
    mapping(bytes32 => uint256) private certIdByNo;

    event ProductRegistered(uint256 indexed productId, string code, string enterprise, uint256 at);
    event TraceSubmitted(uint256 indexed productId, string eventType, string payloadHash, uint256 at);
    event CertificateIssued(uint256 indexed certId, string certNo, string certHash, uint256 at);
    event CertificateRevoked(uint256 indexed certId, string certNo, string reason, uint256 at);

    modifier onlyRole(Role r) {
        require(roles[msg.sender] == r || roles[msg.sender] == Role.Admin, "role denied");
        _;
    }

    constructor() {
        admin = msg.sender;
        roles[msg.sender] = Role.Admin;
    }

    function grantRole(address account, Role role) external onlyRole(Role.Admin) {
        roles[account] = role;
    }

    /* ---------------- 产品与溯源环节 ---------------- */

    function registerProduct(
        string calldata code,
        string calldata name,
        string calldata origin,
        string calldata enterprise
    ) external onlyRole(Role.Enterprise) returns (uint256 productId) {
        bytes32 codeKey = keccak256(bytes(code));
        require(productIdByCode[codeKey] == 0, "code exists");

        productId = ++productCount;
        products[productId] = Product(productId, code, name, origin, enterprise, block.timestamp, true);
        productIdByCode[codeKey] = productId;

        emit ProductRegistered(productId, code, enterprise, block.timestamp);
    }

    /**
     * @param payloadHash 后端对溯源事件载荷做 SHA-256 后得到的十六进制摘要
     */
    function addTraceEvent(
        uint256 productId,
        string calldata eventType,
        string calldata payloadHash
    ) external onlyRole(Role.Enterprise) {
        require(products[productId].exists, "product not found");
        eventsOf[productId].push(
            TraceEvent(productId, eventType, payloadHash, block.timestamp, msg.sender)
        );
        emit TraceSubmitted(productId, eventType, payloadHash, block.timestamp);
    }

    /* ---------------- 认证证书 ---------------- */

    function issueCertificate(
        string calldata certNo,
        string calldata productCode,
        string calldata certHash,
        uint256 validFrom,
        uint256 validTo
    ) external onlyRole(Role.Issuer) returns (uint256 certId) {
        bytes32 certKey = keccak256(bytes(certNo));
        require(certIdByNo[certKey] == 0, "cert exists");
        require(validTo > validFrom, "invalid period");

        certId = ++certCount;
        certs[certId] = Certificate(certId, certNo, productCode, certHash, validFrom, validTo, false, true);
        certIdByNo[certKey] = certId;

        emit CertificateIssued(certId, certNo, certHash, block.timestamp);
    }

    function revokeCertificate(string calldata certNo, string calldata reason) external onlyRole(Role.Issuer) {
        uint256 certId = certIdByNo[keccak256(bytes(certNo))];
        require(certId != 0, "cert not found");
        require(!certs[certId].revoked, "already revoked");

        certs[certId].revoked = true;
        emit CertificateRevoked(certId, certNo, reason, block.timestamp);
    }

    /* ---------------- 查询与校验 ---------------- */

    function getProduct(uint256 productId) external view returns (Product memory) {
        require(products[productId].exists, "product not found");
        return products[productId];
    }

    function getProductIdByCode(string calldata code) external view returns (uint256) {
        return productIdByCode[keccak256(bytes(code))];
    }

    function getEvents(uint256 productId) external view returns (TraceEvent[] memory) {
        return eventsOf[productId];
    }

    function getCertificate(string calldata certNo) external view returns (Certificate memory) {
        uint256 certId = certIdByNo[keccak256(bytes(certNo))];
        require(certId != 0, "cert not found");
        return certs[certId];
    }

    /**
     * @notice 验真：调用方传入根据证书关键字段重新计算的指纹，与链上存证比对。
     *         同时校验证书未被撤销且在有效期内。
     */
    function verifyCertificate(string calldata certNo, string calldata expectedHash)
        external
        view
        returns (bool hashMatch, bool inPeriod, bool active)
    {
        uint256 certId = certIdByNo[keccak256(bytes(certNo))];
        if (certId == 0) return (false, false, false);

        Certificate storage c = certs[certId];
        hashMatch = keccak256(bytes(c.certHash)) == keccak256(bytes(expectedHash));
        inPeriod = block.timestamp >= c.validFrom && block.timestamp <= c.validTo;
        active = !c.revoked && inPeriod;
    }
}
