# ONEcainTAP — Digital Barangay Service Management System

**Municipality of Cainta, Rizal, Philippines**

A mobile-first full-stack web application for requesting, reviewing, verifying, and issuing barangay certificates and clearances across the Municipality of Cainta.

---

## Features

- **Certificate Requests (7 Document Types):**
  - Barangay Clearance
  - Certificate of Residency
  - Certificate of Indigency
  - Barangay Certification
  - Barangay Resident ID Card
  - Barangay Business Clearance
  - First Time Jobseeker Certificate (RA 11261)
- **Resident Portal:** Account registration/sign-in, self and third-party (authorized representative) applications, valid ID & authorization letter uploads, duplicate active-request protection, pickup/delivery scheduling, and real-time status notifications.
- **Admin / Staff Desk:** Request queue filtering, document inspection, approve/review/reject workflow, analytics dashboard, transaction history, and audit logs.
- **E-Certificate & QR Verification:** Printable/downloadable PDF e-certificates (`jspdf` + `html2canvas`) with QR code verification via `/api/verify-certificate/:hash`.
- **Mobile-First Gate:** Desktop browsers show a PhilSys Mobile Gateway QR screen with a **Simulate Mobile View** option for PC testing.

---

## Tech Stack

- **Frontend (`client/`):** React 18, Vite 6, Tailwind CSS 3, Lucide Icons, `qrcode`, `jspdf`, `html2canvas`, `canvas-confetti`
- **Backend (`server/`):** Node.js, Express 4, Multer (file uploads), CORS, dotenv
- **Database (`database/`):** MySQL / MariaDB (XAMPP) via `mysql2`, with automatic local JSON fallback (`server/data_store.json`) when MySQL is unavailable

---

## Project Structure

```text
onecainta/
├── client/          # React + Vite frontend (builds to client/dist)
├── server/          # Express API + static frontend host (port 5000)
│   ├── src/
│   │   ├── index.js # API routes, CORS, rate limiting, static serving
│   │   └── db.js    # MySQL connection + local JSON fallback store
│   └── uploads/     # Uploaded resident IDs and authorization letters
├── database/
│   └── onecaintap_db.sql
├── package.json     # Root scripts (dev, build, start)
└── start.bat        # Windows one-click build & server launcher
```

---

## Prerequisites

1. **Node.js (v18+ LTS) & npm**
2. **XAMPP** (for MySQL & phpMyAdmin) — *optional if you want to run with the local JSON fallback, but recommended for full persistence*
3. **Tunnel tool (for opening on a smartphone):**
   - [Cloudflare Tunnel (`cloudflared`)](https://github.com/cloudflare/cloudflared/releases/latest) *(recommended — avoids ISP DNS blocks and browser warning screens)*
   - or [ngrok](https://ngrok.com/)

> **Windows PowerShell note:** If PowerShell blocks `npm` with *"running scripts is disabled on this system"*, use **Command Prompt (`cmd`)** or run `npm.cmd` instead of `npm`.

---

## Installation

### 1. Install Node.js dependencies
Open **Command Prompt (`cmd`)** in the project root (`onecainta/`) and install dependencies for the root, client, and server:

```cmd
npm install
cd client && npm install
cd ..\server && npm install
cd ..
```

### 2. Set up the Database (XAMPP MySQL)
1. Open **XAMPP Control Panel** and start **Apache** and **MySQL**.
2. Open `http://localhost/phpmyadmin` in your browser.
3. Create a database named `onecaintap_db` and import `database/onecaintap_db.sql`.
   - *Note:* If `onecaintap_db` does not exist yet when the backend starts, `server/src/db.js` will also attempt to create it and seed the schema from `database/onecaintap_db.sql` automatically.
4. *(Optional)* If your MySQL port, user, or password differs from XAMPP defaults (`localhost:3306`, user `root`, empty password), create a `server/.env` file:
   ```env
   PORT=5000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=onecaintap_db
   ALLOWED_ORIGINS=
   ```

> **If MySQL is stopped:** The backend falls back to `server/data_store.json`. Make sure `server/data_store.json` contains user records (or delete it so `server/src/db.js` recreates the default seed users).

---

## How to Run & Open the System

### Option A: One-Click Build & Start (Windows — Recommended)
1. Start **MySQL** in XAMPP Control Panel.
2. Double-click **`start.bat`** (or run from Command Prompt):
   ```cmd
   npm run build
   npm start
   ```
3. Leave the **ONEcainTAP Server** window open.
4. Open **`http://localhost:5000`** in your browser.
   - Health check endpoint: `http://localhost:5000/api/health`

### Option B: Development Mode (Live Reload)
Run both the Express backend (port `5000`) and Vite dev server (port `5173`, proxying `/api` and `/uploads`) from the project root:

```cmd
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### Testing on a PC / Laptop Browser
Because ONEcainTAP is mobile-first, opening it on a wide desktop screen displays the **Mobile-Only Gateway** QR screen. Click **"Simulate Mobile View"** on that screen to test the full mobile UI directly on your PC.

---

## How to Open on Your Phone (Public Tunnel)

Keep **MySQL** and the **ONEcainTAP Server (port `5000`)** running on your PC, then expose port `5000` in a **second terminal**:

### Using Cloudflare Tunnel (Recommended)
1. Install `cloudflared` once (in Command Prompt, then reopen Command Prompt):
   ```cmd
   winget install --id Cloudflare.cloudflared
   ```
2. Make sure `*.trycloudflare.com` (or your specific `ALLOWED_ORIGINS` URL in `server/.env`) is allowed by CORS in `server/src/index.js`.
3. Start the tunnel:
   ```cmd
   cloudflared tunnel --url http://127.0.0.1:5000
   ```
4. Copy the generated `https://....trycloudflare.com` link and open it on your phone.

### Using ngrok
1. Run:
   ```cmd
   ngrok http 5000
   ```
2. Copy the `https://....ngrok-free.app` (or `.dev`) **Forwarding** URL and open it directly in **Chrome or Safari** on your phone (avoid Messenger's in-app browser), then tap **Visit Site**.
3. **If your phone shows `ERR_NAME_NOT_RESOLVED`:** Some local ISPs block `ngrok-free.app` DNS. On Android, set **Settings → Network & internet → Private DNS** to `dns.google` or `one.one.one.one` (or switch to Cloudflare Tunnel above so visitors don't have to change DNS).

---

## Demo Credentials

### When using XAMPP MySQL (`database/onecaintap_db.sql`)
- **Admin:** `admin@cainta.gov.ph` / `admin123`

### When using fresh `server/src/db.js` local fallback seed
- **Admin:** `admin@cainta.gov.ph` / `Admin@2026!`
- **Staff:** `staff@cainta.gov.ph` / `Staff@2026!`
- **Resident:** `juan.delacruz@gmail.com` / `Resident@2026!`

---

## Request Status Flow

1. **Pending** (`pending`) — Request submitted, awaiting verification
2. **Reviewing** (`reviewing`) — Under review by Barangay staff/admin
3. **Approved** (`approved`) / **Ready** (`ready`) — Approved; e-certificate available for download/printing
4. **Completed** (`completed`) — Claimed or delivered
5. **Rejected** (`rejected`) — Declined with admin remarks

---

## License

Developed for the Municipality of Cainta, Rizal for academic/prototype demonstration purposes.
