import React, { useState, useRef, useCallback } from 'react';
import axios from 'axios';
import './ipfs.css';

const IPFSUpload = ({ onHashGenerated }) => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [fileInfo, setFileInfo] = useState(null);
  const fileInputRef = useRef(null);

  const PINATA_API_KEY = '417ae0c399e390f14e23';
  const PINATA_API_SECRET = 'b084c227e8bcc0c5899b7e72a15eb1a670d129846e9f513340d6d7133052a986';

  const compressImage = (file, maxWidth = 800, quality = 0.7) => {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/')) return resolve(file);

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;

          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            if (!blob || blob.size >= file.size) resolve(file);

            else resolve(new File([blob], file.name, { type: file.type, lastModified: Date.now() }));
          }, file.type, quality);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const uploadToPinata = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post('https://api.pinata.cloud/pinning/pinFileToIPFS', formData, {
        maxBodyLength: Infinity,
        headers: {
          'Content-Type': `multipart/form-data`,
          pinata_api_key: PINATA_API_KEY,
          pinata_secret_api_key: PINATA_API_SECRET,
        },
        onUploadProgress: (e) => {
          if (e.lengthComputable) {
            const progress = (e.loaded / e.total) * 100;
            setUploadProgress(progress);
          }
        },
      });

      return res.data.IpfsHash; // This is your IPFS hash
    } catch (err) {
      console.error('Pinata upload error:', err);
      throw new Error('Failed to upload to Pinata');
    }
  };

  const handleFileUpload = useCallback(async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
    if (file.size > MAX_FILE_SIZE) {
      alert(`File too large. Max allowed: ${(MAX_FILE_SIZE / (1024 * 1024)).toFixed(1)}MB`);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setFileInfo(null);

    try {
      setFileInfo({
        name: file.name,
        type: file.type,
        size: file.size,
        originalSize: file.size,
      });

      const processedFile = await compressImage(file);
      const ipfsHash = await uploadToPinata(processedFile);

      setFileInfo(prev => ({
        ...prev,
        size: processedFile.size,
        compressed: processedFile.size < file.size,
        ipfsHash
      }));

      onHashGenerated(ipfsHash);
      console.log('File uploaded to IPFS:', ipfsHash);

    } catch (error) {
      alert(error.message);
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 1000);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [onHashGenerated]);

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };
  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    const files = e.dataTransfer.files;
    if (files.length > 0) handleFileUpload({ target: { files } });
  };

  return (
    <div className="ipfs-upload-container">
      <div className={`upload-area ${uploading ? 'uploading' : ''}`}
           onDragOver={handleDragOver} onDrop={handleDrop}>
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileUpload}
          accept="*/*"
          disabled={uploading}
          className="file-input"
        />
        <div className="upload-content">
          {uploading ? (
            <>
              <div className="upload-icon">⏳</div>
              <div className="upload-text">Uploading...</div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${uploadProgress}%` }}></div>
              </div>
              <div className="progress-text">{Math.round(uploadProgress)}%</div>
            </>
          ) : (
            <>
              <div className="upload-icon">📁</div>
              <div className="upload-text">
                <strong>Choose File</strong> or drag & drop here
              </div>
              <div className="upload-subtext">Max file size: 50MB • Images are auto-compressed</div>
            </>
          )}
        </div>
      </div>

      {fileInfo && (
        <div className="file-info">
          <div className="file-info-header">
            <span className="file-name">{fileInfo.name}</span>
            <span className="file-size">
              {formatFileSize(fileInfo.size)}
              {fileInfo.compressed && <span className="compressed-badge"> (compressed)</span>}
            </span>
          </div>
          <div className="file-type">{fileInfo.type}</div>
          {fileInfo.ipfsHash && (
            <div className="file-hash">
              IPFS Hash: <a href={`https://gateway.pinata.cloud/ipfs/${fileInfo.ipfsHash}`} target="_blank" rel="noreferrer">{fileInfo.ipfsHash}</a>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default IPFSUpload;
