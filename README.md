# Medical Data Storage - Blockchain System

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
cd client && npm install
```

### 2. Start Ganache
- Open Ganache GUI
- Create new workspace or quickstart
- Ensure it's running on port 7545

### 3. Compile and Deploy Contracts
```bash
truffle compile
truffle migrate --reset
```

### 4. Copy Contract ABI
```bash
cp build/contracts/MedicalDataStorage.json client/build/contracts/
```

### 5. Start Frontend
```bash
npm run dev
```

## Features
- Add medical records with IPFS hash storage
- Doctor authorization system
- Patient record retrieval
- Secure blockchain storage
- Web3 integration

## Usage
1. Authorize doctors using admin account
2. Add medical records with patient address and data hash
3. Retrieve patient records by address
4. Deactivate records when needed

## Smart Contract Functions
- `authorizeDoctor(address)` - Authorize a doctor
- `addMedicalRecord(address, string)` - Add medical record
- `getPatientRecords(address)` - Get patient records
- `deactivateRecord(uint256)` - Deactivate a record