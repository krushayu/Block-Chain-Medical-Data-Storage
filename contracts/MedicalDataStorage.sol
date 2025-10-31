// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract MedicalDataStorage {
    struct MedicalRecord {
        uint256 id;
        address patient;
        address doctor;
        string dataHash;
        uint256 timestamp;
        bool isActive;
    }
    
    mapping(uint256 => MedicalRecord) public records;
    mapping(address => uint256[]) public patientRecords;
    mapping(address => bool) public authorizedDoctors;
    
    uint256 public recordCount;
    address public admin;
    
    event RecordAdded(uint256 indexed recordId, address indexed patient, address indexed doctor);
    event DoctorAuthorized(address indexed doctor);
    event RecordDeactivated(uint256 indexed recordId);
    
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }
    
    modifier onlyAuthorizedDoctor() {
        require(authorizedDoctors[msg.sender], "Only authorized doctors can add records");
        _;
    }
    
    constructor() {
        admin = msg.sender;
        authorizedDoctors[msg.sender] = true;
    }
    
    function authorizeDoctor(address _doctor) external onlyAdmin {
        authorizedDoctors[_doctor] = true;
        emit DoctorAuthorized(_doctor);
    }
    
    function addMedicalRecord(address _patient, string memory _dataHash) external onlyAuthorizedDoctor {
        recordCount++;
        records[recordCount] = MedicalRecord({
            id: recordCount,
            patient: _patient,
            doctor: msg.sender,
            dataHash: _dataHash,
            timestamp: block.timestamp,
            isActive: true
        });
        
        patientRecords[_patient].push(recordCount);
        emit RecordAdded(recordCount, _patient, msg.sender);
    }
    
    function getPatientRecords(address _patient) external view returns (uint256[] memory) {
        return patientRecords[_patient];
    }
    
    function deactivateRecord(uint256 _recordId) external {
        require(records[_recordId].doctor == msg.sender || msg.sender == admin, "Unauthorized");
        records[_recordId].isActive = false;
        emit RecordDeactivated(_recordId);
    }
}