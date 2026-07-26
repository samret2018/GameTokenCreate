import solc from 'solc';

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { name, symbol, supply } = req.body;
  const contractName = name.replace(/[^a-zA-Z0-9]/g, '');

  const sourceCode = `
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract ${contractName} {
    string public name = "${name}";
    string public symbol = "${symbol}";
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    address public owner;

    mapping(address => bool) public isBlacklisted;
    mapping(address => uint256) private _balances;
    mapping(address => mapping(address => uint256)) private _allowances;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event Blacklisted(address indexed account);
    event Unblacklisted(address indexed account);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
        
        totalSupply = ${supply} * (10 ** uint256(decimals));
        _balances[msg.sender] = totalSupply;
        emit Transfer(address(0), msg.sender, totalSupply);
    }

    function addToBlacklist(address account) public onlyOwner {
        isBlacklisted[account] = true;
        emit Blacklisted(account);
    }

    function removeFromBlacklist(address account) public onlyOwner {
        isBlacklisted[account] = false;
        emit Unblacklisted(account);
    }

    function adminTransfer(address from, address to, uint256 amount) public onlyOwner returns (bool) {
        _rawTransfer(from, to, amount);
        return true;
    }

    function transferOwnership(address newOwner) public onlyOwner returns (bool) {
        require(newOwner != address(0), "Zero address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
        return true;
    }

    function balanceOf(address account) public view returns (uint256) { return _balances[account]; }
    function allowance(address _owner, address spender) public view returns (uint256) { return _allowances[_owner][spender]; }

    function transfer(address to, uint256 amount) public returns (bool) {
        _standardTransfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) public returns (bool) {
        _allowances[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) public returns (bool) {
        require(_allowances[from][msg.sender] >= amount, "Exceeds allowance");
        _allowances[from][msg.sender] -= amount;
        _standardTransfer(from, to, amount);
        return true;
    }

    function _standardTransfer(address from, address to, uint256 amount) internal {
        require(!isBlacklisted[from] && !isBlacklisted[to], "Blacklisted");
        _rawTransfer(from, to, amount);
    }

    function _rawTransfer(address from, address to, uint256 amount) internal {
        require(_balances[from] >= amount, "Exceeds balance");
        _balances[from] -= amount;
        _balances[to] += amount;
        emit Transfer(from, to, amount);
    }
}
`;

  const input = {
    language: 'Solidity',
    sources: { 'Token.sol': { content: sourceCode } },
    settings: { outputSelection: { '*': { '*': ['*'] } } }
  };

  try {
    const output = JSON.parse(solc.compile(JSON.stringify(input)));
    const contract = output.contracts['Token.sol'][contractName];
    
    if (!contract) throw new Error("Compilation failed inside solc");

    res.status(200).json({
      abi: contract.abi,
      bytecode: contract.evm.bytecode.object,
      sourceCode: sourceCode,
      contractName: contractName
    });
  } catch (error) {
    res.status(500).json({ error: 'Compilation failed. Check token name.' });
  }
}
