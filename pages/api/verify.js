import axios from 'axios';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { address, sourceCode, contractName } = req.body;
  const apiUrl = 'https://bkcscan.com/api'; // ใช้ของ Mainnet

  try {
    const params = new URLSearchParams({
      module: 'contract',
      action: 'verifysourcecode',
      contractaddress: address,
      sourceCode: sourceCode,
      codeformat: 'solidity-single-file',
      contractname: contractName,
      compilerversion: 'v0.8.20+commit.a1b79de6', // ต้องเป็นเวอร์ชันที่ตรงกับ solc 0.8.20
      optimizationUsed: '0'
    });

    const response = await axios.post(apiUrl, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    if (response.data.status === '1') {
      res.status(200).json({ success: true, guid: response.data.result });
    } else {
      res.status(400).json({ success: false, message: response.data.result });
    }
  } catch (error) {
    res.status(500).json({ error: 'Verification API failed' });
  }
}
