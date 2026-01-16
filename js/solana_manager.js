function SolanaManager() {
  this.connected = false;
  this.provider = null;
  this.connection = null;

  // Initialize connection (Using Devnet for testing, change to 'mainnet-beta' for production)
  if (window.solanaWeb3) {
    this.connection = new window.solanaWeb3.Connection(
      // Public mainnet is often rate-limited. 
      // If you see "429" errors, consider using a free RPC from Helius/QuickNode/Alchemy.
      // For now, we use the public one with a confirmed commitment.
      'https://api.mainnet-beta.solana.com', 
      'confirmed'
    );
  }

  this.setupUI();
}

SolanaManager.prototype.setupUI = function() {
  var container = document.querySelector(".above-game");
  if (!container) return;

  // Create Connect Wallet Button
  var btn = document.createElement("a");
  btn.className = "restart-button"; // Reuse existing style
  btn.innerText = "Connect Wallet";
  btn.style.marginLeft = "10px";
  btn.style.backgroundColor = "#9945FF"; // Solana Purple
  btn.style.cursor = "pointer";

  var self = this;
  btn.addEventListener("click", function() {
    self.connect();
  });

  container.appendChild(btn);
  this.button = btn;
};

SolanaManager.prototype.connect = function() {
  var self = this;
  // Check for Solana provider (Phantom, Solflare, or Seeker's built-in dApp browser injection)
  var provider = window.solana;

  if (provider) {
    provider.connect()
      .then(function(resp) {
        self.connected = true;
        self.provider = provider;
        var pubKey = resp.publicKey.toString();
        self.button.innerText = pubKey.slice(0, 4) + "..." + pubKey.slice(-4);
        console.log("Connected to wallet:", pubKey);
      })
      .catch(function(err) {
        console.error("Connection failed", err);
      });
  } else {
    alert("Solana wallet not found! If you are on Seeker, please open this app in the dApp Store browser.");
  }
};

SolanaManager.prototype.recordScore = function(score) {
  console.log("Preparing to record score:", score);
  
  if (!this.connected || !this.provider) {
    console.log("Cannot record score: Wallet not connected.");
    alert("Game Over! Connect your wallet to save your score on-chain next time.");
    return;
  }

  if (!this.connection) {
    console.error("Solana connection object is missing.");
    alert("Network error: Solana connection not initialized.");
    return;
  }

  var self = this;
  var solana = window.solanaWeb3;
  var publicKey = this.provider.publicKey;
  var MEMO_PROGRAM_ID = new solana.PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcQb");

  // Use a proper promise chain to catch errors at any stage (blockhash or signing)
  this.connection.getLatestBlockhash()
    .then(function(hashInfo) {
      var transaction = new solana.Transaction({
        feePayer: publicKey,
        recentBlockhash: hashInfo.blockhash
      });

      // Add a Memo instruction to record the score on-chain
      transaction.add(
        new solana.TransactionInstruction({
          keys: [{ pubkey: publicKey, isSigner: true, isWritable: true }],
          programId: MEMO_PROGRAM_ID,
          data: new TextEncoder().encode("2048 Game Record: " + score + " points")
        })
      );

      return self.provider.signAndSendTransaction(transaction);
    })
    .then(function(signature) {
      var txId = signature.signature || signature; // Handle different wallet return types
      console.log("Score recorded on-chain:", txId);
      alert("Game Over! Your score of " + score + " has been recorded on Solana.\nTx: " + txId);
    })
    .catch(function(err) {
      console.error("Failed to record score (Network or User Cancelled):", err);
      alert("Upload Failed: " + (err.message || err));
    });
};