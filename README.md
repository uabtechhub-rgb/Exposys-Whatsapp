# Exposys WhatsApp Platform

Welcome to the **Exposys WhatsApp Platform**—an enterprise-grade WhatsApp Internship Outreach and Candidate Management System built specifically for **Exposys Data Labs**. 

This system provides a full-stack workflow to parse candidate spreadsheets dynamically, map arbitrary custom fields, compose template-based WhatsApp outreach messages with high-fidelity live simulations, track applicant clicks, and audit visual performance analytics.

---

## 🚀 Key Features

### 1. Dynamic Dataset Field Mapper
- **Universal CSV Uplink**: Upload any `.csv` formatted dataset containing candidates.
- **Columns Auto-Detection**: Smart header inference instantly maps candidate names and mobile numbers.
- **Unrestricted Custom Attributes**: Parses all residual spreadsheet columns (e.g., `Selected Domain`, `University Name`, `Batch Year`) as dynamic variables (`customFields`).
- **One-Tap Placeholder Injection**: Visually select any dataset column to insert custom placeholders (e.g., `{{University Name}}`) directly into templates.

### 2. High-Fidelity Mobile Simulation Preview
- **Interactive WhatsApp Wireframe**: Features a sleek mock device displaying real-time preview of the compiled template.
- **Dynamic Variable Substitution**: Automatically injects actual values from your file's first candidate to show an exact representation of what the target user will receive.
- **Simulated Quick Reply Buttons**: Interactive widgets (e.g., `[ Interested ]` button) with responsive callback logic to trace user engagement.

### 3. Bulletproof Campaign Simulation Dispatch
- **Asynchronous Broadcasting**: Simulates batch-outreach dispatches across candidates on background processing intervals.
- **Status Lifecycle Tracker**: Transitions messages through `pending` ➔ `sent` ➔ `delivered` ➔ `interested` streams.
- **Error Protection**: Safe, structured schemas backed by Firestore validation logic.

### 4. Direct Response Pipeline & Performance Analytics
- **Live Interested Feeds**: Tracks incoming interest indicators with complete candidate profile detail cards, mapping their original spreadsheet context.
- **Data-Driven Cockpit**: Visualizes key metrics (Total Leads, Processed Messages, Conversion Rate) through clean Recharts charts.

---

## 🛠️ Stack & Architecture

This application utilizes a robust, production-ready full-stack topology:

- **Client SPA**: Built using **React 19** with **Vite 6** to deliver an ultra-fast interface.
- **Server Router**: Supported by **Express 4** running a custom unified asset and API layer.
- **Styling**: Structured using modern **Tailwind CSS Utility Engine** for visually optimized, high-contrast typography and fluid component containers.
- **Persistence & Rules**: Powered by **Firebase Firestore** with robust, secured rule definitions (`firestore.rules`).
- **Animations**: Driven by **motion** (`motion/react`) for intuitive transitions.

---

## 📦 Directory Structure

```text
├── server.ts                  # Multi-threaded development and Express application entry point
├── firestore.rules            # Granular client-side Firestore security rules
├── package.json               # Backend & frontend node package manifests
├── src/
│   ├── main.tsx               # Primary React DOM bootstrap entrypoint
│   ├── App.tsx                # Master route switcher and central visual layout
│   ├── types.ts               # Core enterprise TypeScript type, interface, and enum definitions
│   └── components/
│       ├── Campaigns.tsx      # Campaign generator, CSV mapper, & WhatsApp simulation node
│       ├── Interested.tsx     # Live response feed of candidate registrations
│       ├── Analytics.tsx      # Strategic chart engines visualizing reach & conversion ratios
│       ├── Dashboard.tsx      # Master dashboard panel orchestrating active metrics
│       ├── Sidebar.tsx        # Responsive main application navigation drawer
│       ├── Settings.tsx       # Configuration and system settings management
│       └── Login.tsx          # Secured authentication hub
└── dist/                      # Fully compiled bundle folder holding React UI & NodeJS server
```

---

## ⚙️ Local Development Instructions

### Prerequisites
Make sure you have Node.js (version 18 or higher) and npm installed.

### 1. File Preparation
If this is your first local build, populate your `.env` file based on `.env.example`:
```bash
JWT_SECRET=your_secure_hash_secret
GEMINI_API_KEY=your_gemini_key_if_applicable
NODE_ENV=development
```

### 2. Installations & Dependencies
Install workspace libraries:
```bash
npm install
```

### 3. Run Development Server
Boot the live compilation workspace (Express + Vite server running on port `3000`):
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the client.

### 4. Build and Production Run
This project uses a unified script that bundles the client assets into the static context and wraps the backend `server.ts` into a fast, portable CommonJS bundle:
```bash
# Build both client SPA and server bundle
npm run build

# Start the optimized server in standalone container mode
npm run start
```
The compiled output is located under `./dist/server.cjs` and the static web directories.

---

## 🔒 Security & Optimization Compliance
- **Server-Side API Route Proxying**: Keeps all core secrets (like JWT and Firebase administrative hashes) hidden from client exposure.
- **ESModule Auto-Wrapping**: Bundles dependencies intelligently into clean ES / CommonJS assets to optimize container load speeds and hot-path memory footprints in server environments.
