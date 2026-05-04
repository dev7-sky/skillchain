import { useEffect, useState } from "react";
import { connectWallet, shortenAddress, connectWithPrivateKey, disconnectWallet } from "../lib/web3";

function WalletButton() {
  const [address, setAddress] = useState(localStorage.getItem("walletAddress") || "");
  const [error, setError] = useState("");
  const [showPk, setShowPk] = useState(false);
  const [privateKey, setPrivateKey] = useState("");

  useEffect(() => {
    if (!window.ethereum) return;

    const handler = (accounts) => {
      const next = accounts[0] || "";
      setAddress(next);
      if (next) {
        localStorage.setItem("walletAddress", next);
      } else {
        localStorage.removeItem("walletAddress");
      }
      window.dispatchEvent(new Event("walletChanged"));
    };

    window.ethereum.on("accountsChanged", handler);
    return () => window.ethereum.removeListener("accountsChanged", handler);
  }, []);

  const handleConnect = async () => {
    setError("");
    if (!window.ethereum) {
      setError(
        "MetaMask not detected. Install it from https://metamask.io/download.html or use 'Connect with Private Key' for local demo."
      );
      setShowPk(true);
      return;
    }

    try {
      const account = await connectWallet();
      setAddress(account);
      localStorage.setItem("walletAddress", account);
      window.dispatchEvent(new Event("walletChanged"));
    } catch (e) {
      // show friendly messages for common errors
      if (e && e.code === 4001) {
        setError("Connection request was rejected in MetaMask.");
      } else if (e && e.message) {
        setError(e.message);
      } else {
        setError("Wallet connection failed");
      }
      // offer the private-key fallback
      setShowPk(true);
    }
  };

  const handleConnectPk = async () => {
    setError("");
    try {
      if (!privateKey) {
        setError("Enter a private key starting with 0x");
        return;
      }
      const addr = await connectWithPrivateKey(privateKey.trim());
      setAddress(addr);
      localStorage.setItem("walletAddress", addr);
      setShowPk(false);
      window.dispatchEvent(new Event("walletChanged"));
    } catch (e) {
      setError(e.message || "Private key connect failed");
    }
  };

  const handleDisconnect = () => {
    disconnectWallet();
    setAddress("");
    setShowPk(false);
    setPrivateKey("");
  };

  return (
    <div className="wallet-box">
      {address ? (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div className="wallet-connected">Wallet: {shortenAddress(address)}</div>
          <button onClick={handleDisconnect}>Disconnect</button>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={handleConnect}>Connect Wallet</button>
          <button onClick={() => setShowPk((s) => !s)}>Connect with Private Key</button>
        </div>
      )}
      {showPk ? (
        <div style={{ marginTop: 8 }}>
          <input
            type="text"
            placeholder="0xPRIVATEKEY..."
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            style={{ width: 260, padding: 6 }}
          />
          <div style={{ marginTop: 6 }}>
            <button onClick={handleConnectPk}>Use Private Key (demo only)</button>
            <button onClick={() => setShowPk(false)} style={{ marginLeft: 8 }}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}

export default WalletButton;
