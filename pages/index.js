import { useState } from 'react';
import { ethers } from 'ethers';

export default function Home() {
  const [walletAddress, setWalletAddress] = useState('');
  const [formData, setFormData] = useState({ name: '', symbol: '', supply: '' });
  const [status, setStatus] = useState('');
  const [contractAddress, setContractAddress] = useState('');

  const connectWallet = async () => {
    if (!window.ethereum) return alert('กรุณาติดตั้ง MetaMask');
    
    try {
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      await provider.send('eth_requestAccounts', []);
      const signer = provider.getSigner();
      const address = await signer.getAddress();
      
      const network = await provider.getNetwork();
      // 96 = KUB Mainnet, 25925 = KUB Testnet
      if (network.chainId !== 96 && network.chainId !== 25925) {
        alert('กรุณาสลับเครือข่ายเป็น Bitkub Chain');
      } else {
        setWalletAddress(address);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeploy = async () => {
    if (!walletAddress) return alert('กรุณาเชื่อมต่อกระเป๋าก่อน');
    if (!formData.name || !formData.symbol || !formData.supply) return alert('กรุณากรอกข้อมูลให้ครบ');
    
    setStatus('กำลัง Compile Smart Contract...');

    try {
      const res = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      
      if (data.error) throw new Error(data.error);

      setStatus('กรุณากดยืนยัน Transaction ใน MetaMask...');

      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const signer = provider.getSigner();
      
      const factory = new ethers.ContractFactory(data.abi, data.bytecode, signer);
      
      // Deploy Contract
      const contract = await factory.deploy();
      await contract.deployTransaction.wait();

      setContractAddress(contract.address);
      setStatus(`Deploy สำเร็จ! เหรียญทั้งหมดถูกโอนเข้ากระเป๋าของคุณแล้ว (${contract.address})`);

      verifyContract(contract.address, data.sourceCode, data.contractName);

    } catch (error) {
      setStatus(`เกิดข้อผิดพลาด: ${error.message}`);
    }
  };

  const verifyContract = async (address, sourceCode, contractName) => {
    setStatus('กำลังส่ง Verify Source Code ไปที่ KUB Scan...');
    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, sourceCode, contractName })
      });
      const data = await res.json();
      
      if (data.success) {
        setStatus('Verify บน KUB Scan สำเร็จเรียบร้อยแล้ว!');
      } else {
        setStatus(`Verify ล้มเหลว: ${data.message || 'รอดำเนินการ'}`);
      }
    } catch (error) {
      setStatus('ไม่สามารถส่งคำขอ Verify ได้');
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: '50px auto', padding: '20px', fontFamily: 'sans-serif' }}>
      <h2>1109 Project: Token Deployer (Bitkub Chain)</h2>
      
      {!walletAddress ? (
        <button onClick={connectWallet} style={{ padding: '10px 20px', cursor: 'pointer' }}>Connect MetaMask</button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <p style={{ background: '#e0ffe0', padding: '10px' }}>Wallet: {walletAddress}</p>
          
          <input 
            placeholder="Token Name (เช่น My Token)" 
            style={{ padding: '10px' }}
            onChange={e => setFormData({...formData, name: e.target.value})} 
          />
          <input 
            placeholder="Token Symbol (เช่น MTK)" 
            style={{ padding: '10px' }}
            onChange={e => setFormData({...formData, symbol: e.target.value})} 
          />
          <input 
            placeholder="Max Supply (จำนวนเหรียญเต็ม)" 
            type="number" 
            style={{ padding: '10px' }}
            onChange={e => setFormData({...formData, supply: e.target.value})} 
          />
          
          <button onClick={handleDeploy} style={{ padding: '10px', background: '#0070f3', color: 'white', cursor: 'pointer', border: 'none' }}>
            Deploy & Verify Token
          </button>
        </div>
      )}
      
      <p style={{ marginTop: '20px', fontWeight: 'bold', color: '#d9534f' }}>{status}</p>
      {contractAddress && <p>Contract Address: {contractAddress}</p>}
    </div>
  );
}
