# Production Deployment Guide - Smart Canteen Pro

This guide walks you through deploying **Smart Canteen Pro** to a production environment. We will use **Render** (render.com) because it natively supports full-stack JavaScript monorepos, connects directly to GitHub for continuous deployment, and offers a robust, free tier for both web services and static websites.

---

## 📋 Prerequisites

1. **Create a GitHub Repository**:
   * Create a new private or public repository on [GitHub](https://github.com).
   * Push your local codebase to GitHub:
     ```bash
     git init
     git add .
     git commit -m "Initialize Smart Canteen Pro"
     git branch -M main
     git remote add origin https://github.com/YOUR_USERNAME/smart-canteen-pro.git
     git push -u origin main
     ```
2. **MongoDB Atlas Account**:
   * Ensure your IP address access lists are configured in MongoDB Atlas. Under **Network Access**, set the IP to `0.0.0.0/0` (Allow Access from Anywhere) so that hosting platform server nodes can connect to your cluster.
3. **Render Account**:
   * Sign up for a free account at [Render](https://render.com) using your GitHub login.

---

## 🛠️ Step 1: Deploy Backend (Render Web Service)

We will deploy your Express backend (`server/`) as a **Web Service**.

1. Log in to the [Render Dashboard](https://dashboard.render.com).
2. Click **New +** and select **Web Service**.
3. Connect your GitHub repository.
4. Set the following configuration parameters:
   * **Name**: `smart-canteen-backend`
   * **Language**: `Node`
   * **Root Directory**: `server` (This tells Render to execute commands inside the server folder)
   * **Branch**: `main`
   * **Build Command**: `npm install`
   * **Start Command**: `node src/index.js`
   * **Instance Type**: `Free`
5. Scroll down and click **Advanced** -> **Add Environment Variable**. Paste the variables from your local `server/.env`:
   * `PORT`: `5000`
   * `MONGODB_URI`: `mongodb+srv://rikharitanuu_db_user:Tanisha19%40@cluster0.mwi52or.mongodb.net/smart-canteen-pro?retryWrites=true&w=majority&appName=Cluster0`
   * `JWT_SECRET`: `smart_canteen_pro_change_this_secret_key_12345` (Or enter a custom secure key)
   * `CLIENT_URL`: `https://smart-canteen-pro.onrender.com` (Leave this for now; you will update it once the frontend URL is generated!)
   * `RAZORPAY_KEY_ID`: `rzp_test_SuPFQsNYgktkZP`
   * `RAZORPAY_KEY_SECRET`: `Ky515nnWpL7dvgUbPMqVAGFe`
   * `SMTP_HOST`: `smtp.gmail.com`
   * `SMTP_PORT`: `587`
   * `SMTP_SECURE`: `false`
   * `SMTP_USER`: `rikharitanuu@gmail.com`
   * `SMTP_PASS`: `kobt zxdz yoxn dufv`
6. Click **Create Web Service**.
7. Render will now provision a server node, install dependencies, and start your backend.
8. Once started, note the **Live URL** generated at the top left (e.g., `https://smart-canteen-backend.onrender.com`). You will need this for the frontend!

---

## 💻 Step 2: Deploy Frontend (Render Static Site)

We will deploy your React client (`client/`) as a **Static Site** for lightning-fast delivery.

1. In the Render Dashboard, click **New +** and select **Static Site**.
2. Connect the same GitHub repository.
3. Set the following configuration parameters:
   * **Name**: `smart-canteen-pro`
   * **Language**: `HTML/JS`
   * **Root Directory**: `client` (This tells Render to build inside your client folder)
   * **Branch**: `main`
   * **Build Command**: `npm install && npm run build`
   * **Publish Directory**: `dist` (Vite's default build export directory)
4. Scroll down, click **Advanced** -> **Add Environment Variable**:
   * `VITE_API_URL`: `https://smart-canteen-backend.onrender.com` (Paste the backend Web Service live URL you copied in Step 1)
5. Scroll down to **Routes / Redirects**:
   * Render static sites need a redirect rule for React Router single-page apps so that subpaths (like `/profile`, `/cart`) reload correctly:
     * **Source**: `/*`
     * **Destination**: `/index.html`
     * **Action**: `Rewrite`
6. Click **Create Static Site**.
7. Render will install Vite, compile your production static bundles, and publish your frontend to a permanent live URL (e.g., `https://smart-canteen-pro.onrender.com`).

---

## 🔄 Step 3: Complete the Loop (Cors Configuration)

Now that you have your frontend URL, you should update the backend CORS settings to allow secure credentials.

1. Go back to your Render Dashboard and open your **`smart-canteen-backend`** Web Service.
2. Click **Environment** in the left sidebar.
3. Locate the `CLIENT_URL` environment variable.
4. Update its value to your newly created frontend static site URL (e.g., `https://smart-canteen-pro.onrender.com`).
5. Save changes. Render will automatically redeploy the backend with the correct secure headers.

**Namaste! Your Smart Canteen Pro application is now fully deployed and live on the cloud! 🚀**
