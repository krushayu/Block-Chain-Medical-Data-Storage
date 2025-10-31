import React, { useState, useEffect, useRef, useCallback } from 'react';
import Web3 from 'web3';
import MedicalDataStorage from './MedicalDataStorage.json';
import IPFSUpload from './IPFSUpload';
import './App.css';

// Pinata configuration
const PINATA_CONFIG = {
  API_KEY: process.env.REACT_APP_PINATA_API_KEY || 'your-pinata-api-key',
  SECRET_KEY: process.env.REACT_APP_PINATA_SECRET_KEY || 'your-pinata-secret-key',
  JWT: process.env.REACT_APP_PINATA_JWT || 'your-pinata-jwt'
};

// Pinata IPFS service
const pinataService = {
  pinJSONToIPFS: async (jsonData) => {
    try {
      const response = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${PINATA_CONFIG.JWT}`
        },
        body: JSON.stringify({
          pinataContent: jsonData,
          pinataMetadata: {
            name: `medical-record-${Date.now()}.json`
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Pinata API error: ${response.status}`);
      }

      const data = await response.json();
      return data.IpfsHash;
    } catch (error) {
      console.error('Error pinning to IPFS:', error);
      throw new Error(`Failed to pin data to IPFS: ${error.message}`);
    }
  },

  pinFileToIPFS: async (file) => {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const metadata = JSON.stringify({
        name: file.name,
      });
      formData.append('pinataMetadata', metadata);

      const options = JSON.stringify({
        cidVersion: 0,
      });
      formData.append('pinataOptions', options);

      const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${PINATA_CONFIG.JWT}`
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Pinata API error: ${response.status}`);
      }

      const data = await response.json();
      return data.IpfsHash;
    } catch (error) {
      console.error('Error pinning file to IPFS:', error);
      throw new Error(`Failed to pin file to IPFS: ${error.message}`);
    }
  },

  retrieveFromIPFS: (ipfsHash) => {
    return `https://gateway.pinata.cloud/ipfs/${ipfsHash}`;
  }
};

// Chatbot Component
const Chatbot = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState([
    { id: 1, text: "Hello! I'm MedChain Assistant. How can I help you today?", sender: 'bot' }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = () => {
    if (!inputMessage.trim()) return;

    const userMessage = { id: Date.now(), text: inputMessage, sender: 'user' };
    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');

    // Simulate bot response
    setTimeout(() => {
      const responses = [
        "I can help you with adding medical records, viewing patient data, or explaining how MedChain works.",
        "Medical records on MedChain are stored securely on the blockchain and IPFS for maximum security.",
        "You need to connect your wallet first to interact with the MedChain smart contract.",
        "All data is encrypted and stored decentralized, ensuring patient privacy and data integrity.",
        "You can upload medical files directly to IPFS through our secure interface."
      ];
      const randomResponse = responses[Math.floor(Math.random() * responses.length)];
      const botMessage = { id: Date.now() + 1, text: randomResponse, sender: 'bot' };
      setMessages(prev => [...prev, botMessage]);
    }, 1000);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="chatbot-overlay">
      <div className="chatbot-container">
        <div className="chatbot-header">
          <h3>MedChain Assistant</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <div className="chatbot-messages">
          {messages.map(message => (
            <div key={message.id} className={`message ${message.sender}`}>
              {message.text}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <div className="chatbot-input">
          <input
            type="text"
            placeholder="Type your message..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
          />
          <button onClick={handleSendMessage}>Send</button>
        </div>
      </div>
    </div>
  );
};

function App() {
  const [web3, setWeb3] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [contract, setContract] = useState(null);
  const [patientAddress, setPatientAddress] = useState('');
  const [dataHash, setDataHash] = useState('');
  const [records, setRecords] = useState([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({ show: false, message: '', type: '' });
  const [showDisconnectPopup, setShowDisconnectPopup] = useState(false);
  const [showConnectPopup, setShowConnectPopup] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showRecordDialog, setShowRecordDialog] = useState(false);
  const [searchHistory, setSearchHistory] = useState([]);
  const [darkMode, setDarkMode] = useState(false);

  const showNotification = useCallback((message, type = 'success') => {
    setNotification({ show: true, message, type });
    setTimeout(() => setNotification({ show: false, message: '', type: '' }), 5000);
  }, []);

  // Toggle dark mode
  useEffect(() => {
    if (darkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }, [darkMode]);

  // Load data on component mount
  useEffect(() => {
    initWeb3();
    checkWalletConnection();
    
    // Load search history from localStorage
    const savedHistory = localStorage.getItem('medchain-search-history');
    if (savedHistory) {
      setSearchHistory(JSON.parse(savedHistory));
    }
  }, []);

  // Check wallet connection status
  const checkWalletConnection = async () => {
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          await initWeb3();
        } else {
          setIsConnected(false);
          setShowConnectPopup(true);
        }
      } catch (error) {
        console.error('Error checking wallet connection:', error);
        setIsConnected(false);
        setShowConnectPopup(true);
      }
    } else {
      setIsConnected(false);
      setShowConnectPopup(true);
    }
  };

  // Handle wallet account changes
  useEffect(() => {
    if (window.ethereum) {
      const handleAccountsChanged = (accounts) => {
        if (accounts.length === 0) {
          handleDisconnect();
        } else {
          setAccounts(accounts);
          showNotification('Wallet account changed', 'info');
        }
      };

      const handleChainChanged = (chainId) => {
        window.location.reload();
      };

      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);

      return () => {
        if (window.ethereum.removeListener) {
          window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
          window.ethereum.removeListener('chainChanged', handleChainChanged);
        }
      };
    }
  }, [showNotification]);

  const initWeb3 = async () => {
    try {
      if (!window.ethereum) {
        showNotification('Please install MetaMask!', 'error');
        setShowConnectPopup(true);
        return;
      }

      const web3Instance = new Web3(window.ethereum);
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      
      const accounts = await web3Instance.eth.getAccounts();
      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found');
      }

      const networkId = await web3Instance.eth.net.getId();
      const deployedNetwork = MedicalDataStorage.networks[networkId];
      
      if (!deployedNetwork) {
        throw new Error('Contract not deployed on current network');
      }

      const contractInstance = new web3Instance.eth.Contract(
        MedicalDataStorage.abi,
        deployedNetwork.address
      );

      setWeb3(web3Instance);
      setAccounts(accounts);
      setContract(contractInstance);
      setIsConnected(true);
      setShowConnectPopup(false);
      showNotification('Wallet connected successfully!', 'success');
    } catch (error) {
      console.error('Web3 initialization error:', error);
      showNotification(`Failed to connect wallet: ${error.message}`, 'error');
      setShowConnectPopup(true);
    }
  };

  const disconnectWallet = () => {
    setShowDisconnectPopup(true);
  };

  const handleDisconnect = () => {
    setWeb3(null);
    setAccounts([]);
    setContract(null);
    setIsConnected(false);
    setRecords([]);
    setShowDisconnectPopup(false);
    setShowConnectPopup(true);
    showNotification('Wallet disconnected', 'info');
  };

  const addRecord = async () => {
    if (!contract || !patientAddress || !dataHash) {
      showNotification('Please fill all fields', 'error');
      return;
    }
    
    if (!web3?.utils?.isAddress(patientAddress)) {
      showNotification('Please enter a valid Ethereum address', 'error');
      return;
    }
    
    setLoading(true);
    try {
      const transaction = await contract.methods.addMedicalRecord(patientAddress, dataHash)
        .send({ from: accounts[0] });
      
      if (transaction.status) {
        showNotification('Medical record added to blockchain!', 'success');
        setPatientAddress('');
        setDataHash('');
        setRecords([]);
        
        // Add to search history
        addToSearchHistory(patientAddress);
      } else {
        throw new Error('Transaction failed');
      }
    } catch (error) {
      console.error('Error adding record:', error);
      showNotification(`Error adding record: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const getRecords = async () => {
    if (!contract || !patientAddress) {
      showNotification('Please enter patient address', 'error');
      return;
    }
    
    if (!web3?.utils?.isAddress(patientAddress)) {
      showNotification('Please enter a valid Ethereum address', 'error');
      return;
    }
    
    setLoading(true);
    try {
      const recordIds = await contract.methods.getPatientRecords(patientAddress).call();
      const recordDetails = [];
      
      for (let id of recordIds) {
        try {
          const record = await contract.methods.records(id).call();
          const processedRecord = {
            id: record.id?.toString() || id.toString(),
            patient: record.patient || patientAddress,
            doctor: record.doctor || accounts[0] || 'Unknown',
            dataHash: record.dataHash || '',
            timestamp: Number(record.timestamp) || Math.floor(Date.now() / 1000)
          };
          recordDetails.push(processedRecord);
        } catch (recordError) {
          console.error(`Error fetching record ${id}:`, recordError);
        }
      }
      
      setRecords(recordDetails);
      
      // Add to search history
      addToSearchHistory(patientAddress);
      
      showNotification(`Found ${recordDetails.length} medical records`, 'success');
    } catch (error) {
      console.error('Error fetching records:', error);
      showNotification(`Error fetching records: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const addToSearchHistory = (address) => {
    const newHistory = [address, ...searchHistory.filter(addr => addr !== address)].slice(0, 5);
    setSearchHistory(newHistory);
    localStorage.setItem('medchain-search-history', JSON.stringify(newHistory));
  };

  const formatTimestamp = (timestamp) => {
    try {
      const timestampNum = Number(timestamp);
      if (isNaN(timestampNum)) {
        return 'Invalid Date';
      }
      return new Date(timestampNum * 1000).toLocaleString();
    } catch (error) {
      console.error('Error formatting timestamp:', error);
      return 'Invalid Date';
    }
  };

  const viewRecordDetails = (record) => {
    setSelectedRecord(record);
    setShowRecordDialog(true);
  };

  const viewFile = (hash) => {
    try {
      if (!hash) {
        showNotification('No file hash provided', 'error');
        return;
      }

      const ipfsUrl = pinataService.retrieveFromIPFS(hash);
      window.open(ipfsUrl, '_blank');
    } catch (error) {
      console.error('Error viewing file:', error);
      showNotification(`Error viewing file: ${error.message}`, 'error');
    }
  };

  const calculateStats = () => {
    try {
      const totalRecords = records.length;
      const uniquePatients = new Set(records.map(r => r.patient?.toLowerCase())).size;
      const recentRecords = records.filter(record => {
        try {
          const recordTime = Number(record.timestamp) * 1000;
          const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
          return recordTime > oneWeekAgo;
        } catch {
          return false;
        }
      }).length;

      return { totalRecords, uniquePatients, recentRecords };
    } catch (error) {
      console.error('Error calculating stats:', error);
      return { totalRecords: 0, uniquePatients: 0, recentRecords: 0 };
    }
  };

  const { totalRecords, uniquePatients, recentRecords } = calculateStats();

  // Wallet Connection Popup Component
  const WalletConnectPopup = () => (
    <div className="popup-overlay">
      <div className="popup-content">
        <div className="popup-header">
          <h3>🔗 Connect Wallet</h3>
        </div>
        <div className="popup-body">
          <p>Please connect your wallet to use MedChain</p>
          <div className="popup-actions">
            <button className="popup-btn primary" onClick={initWeb3}>
              Connect Wallet
            </button>
            <button className="popup-btn secondary" onClick={() => setShowConnectPopup(false)}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // Wallet Disconnect Popup Component
  const WalletDisconnectPopup = () => (
    <div className="popup-overlay">
      <div className="popup-content">
        <div className="popup-header">
          <h3>🔓 Disconnect Wallet</h3>
        </div>
        <div className="popup-body">
          <p>Are you sure you want to disconnect your wallet?</p>
          <div className="popup-actions">
            <button className="popup-btn danger" onClick={handleDisconnect}>
              Disconnect
            </button>
            <button className="popup-btn secondary" onClick={() => setShowDisconnectPopup(false)}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // Record Details Dialog
  const RecordDetailsDialog = () => {
    if (!selectedRecord) return null;

    return (
      <div className="dialog-overlay">
        <div className="dialog-content">
          <div className="dialog-header">
            <h3>Medical Record Details</h3>
            <button className="close-btn" onClick={() => setShowRecordDialog(false)}>×</button>
          </div>
          <div className="dialog-body">
            <div className="detail-row">
              <label>Record ID:</label>
              <span>#{selectedRecord.id}</span>
            </div>
            <div className="detail-row">
              <label>Patient Address:</label>
              <span className="address">{selectedRecord.patient}</span>
            </div>
            <div className="detail-row">
              <label>Doctor Address:</label>
              <span className="address">{selectedRecord.doctor}</span>
            </div>
            <div className="detail-row">
              <label>Data Hash:</label>
              <span className="hash">{selectedRecord.dataHash}</span>
            </div>
            <div className="detail-row">
              <label>Timestamp:</label>
              <span>{formatTimestamp(selectedRecord.timestamp)}</span>
            </div>
            <div className="detail-row">
              <label>IPFS Link:</label>
              <button 
                className="link-btn"
                onClick={() => viewFile(selectedRecord.dataHash)}
              >
                View on IPFS
              </button>
            </div>
          </div>
          <div className="dialog-actions">
            <button 
              className="btn primary"
              onClick={() => viewFile(selectedRecord.dataHash)}
            >
              📄 View File
            </button>
            <button 
              className="btn secondary"
              onClick={() => setShowRecordDialog(false)}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  const Dashboard = () => (
    <div className="dashboard">
      <div className="welcome-section">
        <h1>Welcome to MedChain</h1>
        <p>Secure, decentralized medical records management powered by blockchain technology</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-info">
            <div className="stat-value">{totalRecords}</div>
            <div className="stat-label">Total Records</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-info">
            <div className="stat-value">{uniquePatients}</div>
            <div className="stat-label">Unique Patients</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🕐</div>
          <div className="stat-info">
            <div className="stat-value">{recentRecords}</div>
            <div className="stat-label">Recent (7 days)</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚡</div>
          <div className="stat-info">
            <div className="stat-value">{isConnected ? 'Connected' : 'Disconnected'}</div>
            <div className="stat-label">Wallet Status</div>
          </div>
        </div>
      </div>

      <div className="quick-actions">
        <h2>Quick Actions</h2>
        <div className="action-grid">
          <button className="action-card" onClick={() => setActiveTab('add')}>
            <div className="action-icon">➕</div>
            <div className="action-text">
              <h3>Add Record</h3>
              <p>Store new medical data on blockchain</p>
            </div>
          </button>
          <button className="action-card" onClick={() => setActiveTab('view')}>
            <div className="action-icon">🎑</div>
            <div className="action-text">
              <h3>View Records</h3>
              <p>Access patient medical history</p>
            </div>
          </button>
          <button className="action-card" onClick={() => setShowChatbot(true)}>
            <div className="action-icon">🤖</div>
            <div className="action-text">
              <h3>Get Help</h3>
              <p>Chat with our assistant</p>
            </div>
          </button>
          <button className="action-card" onClick={disconnectWallet}>
            <div className="action-icon">🔓</div>
            <div className="action-text">
              <h3>Disconnect</h3>
              <p>Secure wallet logout</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );

  const AddRecordTab = () => (
    <div className="tab-content">
      <div className="form-container">
        <div className="form-header">
          <h2>Add Medical Record</h2>
          <p>Securely store medical data on the blockchain using IPFS</p>
        </div>
        
        <IPFSUpload onHashGenerated={setDataHash} />
        
        <div className="input-group">
          <label>Patient Wallet Address</label>
          <input
            type="text"
            placeholder="0x..."
            value={patientAddress}
            onChange={(e) => setPatientAddress(e.target.value)}
            className="form-input"
          />
          {searchHistory.length > 0 && (
            <div className="search-suggestions">
              <label>Recent Searches:</label>
              <div className="suggestion-chips">
                {searchHistory.map((address, index) => (
                  <button
                    key={index}
                    className="suggestion-chip"
                    onClick={() => setPatientAddress(address)}
                  >
                    {address.slice(0, 10)}...{address.slice(-8)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="input-group">
          <label>Data Hash</label>
          <input
            type="text"
            placeholder="IPFS hash or enter manually"
            value={dataHash}
            onChange={(e) => setDataHash(e.target.value)}
            className="form-input"
          />
        </div>
        
        <button 
          onClick={addRecord} 
          className="btn primary large"
          disabled={loading || !patientAddress || !dataHash}
        >
          {loading ? (
            <div className="loading-spinner"></div>
          ) : (
            '🔒 Add to Blockchain'
          )}
        </button>
      </div>
    </div>
  );

  const ViewRecordsTab = () => (
    <div className="tab-content">
      <div className="search-section">
        <h2>Retrieve Medical Records</h2>
        <div className="search-container">
          <div className="search-input-group">
            <input
              type="text"
              placeholder="Enter patient wallet address (0x...)"
              value={patientAddress}
              onChange={(e) => setPatientAddress(e.target.value)}
              className="form-input large"
            />
            <button 
              onClick={getRecords} 
              className="btn primary"
              disabled={loading || !patientAddress}
            >
              {loading ? <div className="loading-spinner small"></div> : '🔍 Search'}
            </button>
          </div>
          
          {searchHistory.length > 0 && (
            <div className="search-history">
              <label>Recent Searches:</label>
              <div className="history-chips">
                {searchHistory.map((address, index) => (
                  <button
                    key={index}
                    className="history-chip"
                    onClick={() => setPatientAddress(address)}
                  >
                    {address.slice(0, 8)}...{address.slice(-6)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="records-section">
        <div className="section-header">
          <h3>Medical Records</h3>
          <span className="record-count">{records.length} records found</span>
        </div>
        
        <div className="records-list">
          {records.map((record, index) => (
            <div 
              key={`${record.id}-${index}`} 
              className="record-item"
              onClick={() => viewRecordDetails(record)}
            >
              <div className="record-main">
                <div className="record-id">Record #{record.id}</div>
                <div className="record-patient">
                  Patient: {record.patient.slice(0, 8)}...{record.patient.slice(-6)}
                </div>
                <div className="record-timestamp">
                  {formatTimestamp(record.timestamp)}
                </div>
              </div>
              <div className="record-actions">
                <button 
                  className="btn icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    viewFile(record.dataHash);
                  }}
                  title="View on IPFS"
                >
                  📄
                </button>
                <div className="record-status active">Verified</div>
              </div>
            </div>
          ))}
          
          {records.length === 0 && !loading && (
            <div className="empty-state">
              <div className="empty-icon">📝</div>
              <h3>No Records Found</h3>
              <p>Search for a patient's records using their wallet address</p>
            </div>
          )}
          
          {loading && (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Loading records...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className={`app ${darkMode ? 'dark' : ''}`}>
      {notification.show && (
        <div className={`notification ${notification.type}`}>
          {notification.message}
        </div>
      )}

      {showConnectPopup && !isConnected && <WalletConnectPopup />}
      {showDisconnectPopup && <WalletDisconnectPopup />}
      {showRecordDialog && <RecordDetailsDialog />}
      <Chatbot isOpen={showChatbot} onClose={() => setShowChatbot(false)} />

      <header className="app-header">
        <div className="header-content">
          <div className="logo">
            <div className="logo-icon">🏥</div>
            <span className="logo-text">MedChain</span>
          </div>
          
          <div className="header-actions">
            <button 
              className="theme-toggle"
              onClick={() => setDarkMode(!darkMode)}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
            
            <button 
              className="chatbot-toggle"
              onClick={() => setShowChatbot(true)}
              title="Chat with Assistant"
            >
              🤖
            </button>
            
            {isConnected ? (
              <div className="wallet-info">
                <div className="connection-status connected"></div>
                <span className="wallet-address">
                  {accounts[0]?.slice(0, 6)}...{accounts[0]?.slice(-4)}
                </span>
                <button 
                  className="btn icon small"
                  onClick={disconnectWallet}
                  title="Disconnect Wallet"
                >
                  🚪
                </button>
              </div>
            ) : (
              <button className="btn primary" onClick={initWeb3}>
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="app-nav">
        {['dashboard', 'add', 'view'].map(tab => (
          <button
            key={tab}
            className={`nav-tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'dashboard' && '📊 Dashboard'}
            {tab === 'add' && '➕ Add Record'}
            {tab === 'view' && '🎑 View Records'}
          </button>
        ))}
      </nav>

      <main className="app-main">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'add' && <AddRecordTab />}
        {activeTab === 'view' && <ViewRecordsTab />}
      </main>

      <footer className="app-footer">
        <div className="footer-content">
          <p>🔒 Secured by Blockchain • ⚡ Powered by Ethereum • 🌐 IPFS via Pinata</p>
          <p>© 2025 MedChain. All rights reserved. | Developed by thekrush@yu</p>
        </div>
      </footer>
    </div>
  );
}

export default App;