# Switching Razorpay to Live Mode - Smart Canteen Pro

This guide outlines how to transition your **Smart Canteen Pro** checkout flow from simulated Test Mode to **Live Mode** to process real UPI, credit card, debit card, and net-banking transactions.

Your application is already dynamically configured to support this switch out-of-the-box! The client checks `import.meta.env.VITE_RAZORPAY_KEY_ID` and the server reads `process.env.RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` automatically.

---

## 🛠️ Step-by-Step Transition

### Step 1: Activate your Razorpay Live Account
1. Go to the [Razorpay Dashboard](https://dashboard.razorpay.com/) and log in.
2. Complete your KYC activation forms (requires basic PAN card, banking details, and simple business category information) if you haven't already.
3. Once active, toggle the switch in the top menu from **Test Mode** to **Live Mode** (the dashboard theme color changes from orange/yellow to blue/indigo).

---

### Step 2: Generate Live API Keys
1. In **Live Mode**, navigate to **Settings** (left sidebar) -> **API Keys**.
2. Click **Generate Live Key**.
3. Copy the two generated keys immediately:
   * **Live Key ID** (starts with **`rzp_live_`**)
   * **Live Key Secret** (starts with secret strings)
   * *Note*: Store these safely; you cannot retrieve the Key Secret again once you close the popup.

---

### Step 3: Update Server Environment Variables
Open your backend configuration file (your local `server/.env` or **Render Web Service Environment Variables**) and replace the old testing credentials:

```env
# Replace rzp_test_... with your rzp_live_... keys
RAZORPAY_KEY_ID=rzp_live_YOUR_LIVE_KEY_ID
RAZORPAY_KEY_SECRET=YOUR_LIVE_KEY_SECRET
```

---

### Step 4: Update Client Environment Variables
To let the React frontend know to load the real payment gateway rather than the test sandbox:

* **If Running Locally**:
  Create/open `client/.env` and add:
  ```env
  VITE_RAZORPAY_KEY_ID=rzp_live_YOUR_LIVE_KEY_ID
  ```
* **If Deployed on the Cloud (Render Static Site)**:
  Go to your **Static Site Dashboard** -> **Environment** and add the variable:
  * **Key**: `VITE_RAZORPAY_KEY_ID`
  * **Value**: `rzp_live_YOUR_LIVE_KEY_ID`

---

## 🔒 Verification & Security Checklist

* **HTTPS Requirement**: Razorpay Live Mode requires your client website to be served over **HTTPS** (e.g. `https://smart-canteen-pro.onrender.com`). Render does this automatically!
* **Min/Max Limits**: Razorpay requires transaction values to be at least **₹1.00** (100 paise).
* **Auto-Settlement**: Live funds are automatically settled into the bank account you registered on your Razorpay dashboard within your settlement cycle (typically T+2 working days).
