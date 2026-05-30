# Activating a Real UPI QR Checkout - Smart Canteen Pro

We have upgraded the virtual UPI QR payment screen inside the Checkout page to read dynamically from your own custom environment parameter (`VITE_UPI_ID`). 

By entering a real, personal, or business UPI ID, your generated checkout QR codes instantly become **100% real and active**! When scanned by any scanning app (GPay, PhonePe, Paytm, BHIM, etc.), the money is sent directly to your bank account!

---

## 🛠️ Step-by-Step Activation

### Step 1: Locate your Real UPI ID
Open your preferred Indian payments app (Google Pay, PhonePe, Paytm, BHIM, or any bank app) and copy your virtual payment address (VPA) / UPI ID:
* Examples:
  * Google Pay: `yourname@okaxis` or `yourname@okicici`
  * PhonePe: `yourname@ybl`
  * Paytm: `yourname@paytm`

---

### Step 2: Configure your Environment File

#### A. If Running Locally:
1. Open or create the `.env` file in the **`client/`** directory:
   `client/.env`
2. Add your UPI ID under the `VITE_UPI_ID` parameter:
   ```env
   VITE_UPI_ID=bhoomisharma675@okhdfcbank  # <-- Enter your real UPI ID here
   ```
3. Restart your React client server to reload the variables:
   ```bash
   npm run dev
   ```

#### B. If Deployed on Cloud Hosting (e.g. Render):
1. Go to your **Static Site Dashboard** -> **Environment** page.
2. Click **Add Environment Variable**:
   * **Key**: `VITE_UPI_ID`
   * **Value**: `bhoomisharma675@okhdfcbank` (Your real UPI ID)
3. Save changes. The site will rebuild and become instantly active.

---

## 🔍 How it Works in Real-Time
1. During checkout, when a user selects **UPI QR Scanner**, the application calls the free **QR Server API** and compiles a standardized Indian UPI Deep Link:
   `upi://pay?pa=YOUR_UPI_ID&pn=Smart Canteen Pro&am=ORDER_AMOUNT&cu=INR`
2. This link encodes the transaction parameters directly into the QR pattern.
3. When customers scan it with a mobile payment app:
   * **Automatic Recipient Identification**: The mobile screen instantly resolves and displays your verified account name linked to the UPI ID (e.g. *Rikharitanuu*).
   * **Automatic Amount Entry**: The exact checkout total (`grandTotal`) is pre-filled and locked in—preventing customers from entering incorrect prices!
   * **Direct Settlement**: Funds clear bank-to-bank instantly with zero transaction/intermediary fees!
