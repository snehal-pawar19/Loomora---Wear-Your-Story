# 🛍️ Loomora – The Shopping Website

Loomora is a modern and responsive **E-commerce Frontend UI** built using **React.js and Vite**. The project focuses on creating a clean, attractive, and user-friendly online shopping experience with product browsing, product details, search, cart, wishlist, and responsive layouts.

## ✨ Features

* 🏠 **Home Page** – Attractive hero section and featured products
* 🆕 **New Arrivals** – Display of newly added products
* 🛍️ **Shop Page** – Browse available products
* 🔎 **Product Search** – Search products easily
* 📦 **Product Details** – View detailed product information
* 🛒 **Shopping Cart** – Add and manage products
* ❤️ **Wishlist** – Save favorite products
* 📱 **Responsive Design** – Optimized for desktop, tablet, and mobile
* 🔄 **React Routing** – Smooth navigation between pages
* ⚡ **Vite** – Fast development and optimized build environment

## 🛠️ Technologies Used

* **React.js**
* **JavaScript (ES6+)**
* **HTML5**
* **CSS3**
* **Vite**
* **React Router**
* **Git & GitHub**

## 📂 Project Structure

```text
Loomora-The-Shopping-Website/
│
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── App.jsx
│   └── main.jsx
│
├── Screenshots/
│   ├── home.png
│   └── new-arrivals.png
│
├── package.json
├── vite.config.js
└── README.md
```

## 📸 Screenshots

### 🏠 Home Page

The Loomora Home Page provides an attractive shopping interface with navigation, hero section, product categories, and featured products.

![Loomora Home Page](Screenshots/Home.png)

### 🆕 New Arrivals

The New Arrivals page displays recently added products in a clean and responsive product-card layout.

![Loomora New Arrivals](Screenshots/Products.png)

## 🚀 Getting Started

Follow these steps to run the project locally.

### 1. Clone the Repository

```bash
git clone https://github.com/snehal-pawar19/Loomora-The-Shopping-Website.git
```

### 2. Navigate to the Project

```bash
cd Loomora-The-Shopping-Website
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

Open the local development URL shown in the terminal.

## 🎯 Project Objectives

The main objectives of Loomora are:

* To develop a modern E-commerce frontend using React.js.
* To understand component-based UI development.
* To implement client-side routing.
* To create reusable product components.
* To implement search, cart, and wishlist functionality.
* To develop a responsive and user-friendly interface.
* To gain practical experience with modern frontend development tools.

## 📚 Learning Outcomes

Through this project, I gained practical experience in:

* React components and props
* React Hooks and state management
* React Router
* Responsive UI development
* Product-card design
* Search and filtering concepts
* Cart and wishlist functionality
* Vite project setup
* Git and GitHub version control

## 🔮 Future Enhancements

* Online payment gateway
* Order tracking
* Admin dashboard
* Product reviews and ratings
* User profile management

## 👩‍💻 Developer

**Snehal Pawar**

🎓 Computer Engineering / Cyber Security Student
💻 Full Stack & Frontend Development Enthusiast

### 🔗 Connect With Me

* GitHub: `https://github.com/snehal-pawar19`
* LinkedIn: `https://linkedin.com/in/snehal-pawar-0884b1278`

## ⭐ Support

If you find this project useful or interesting, consider giving the repository a ⭐ on GitHub.

---

**Loomora – A modern shopping experience built with React.js.**

## Authentication and backend

The backend is an Express API backed by SQLite. Run it from the `backend` folder with Node.js 22 or newer:

```powershell
cd backend
npm install
npm run dev
```

Configure `backend/.env` from `backend/.env.example`. Set `JWT_SECRET` to a unique random value of at least 32 characters; do not use the example placeholder or commit `.env`. The API listens on port 5000 by default, serves `/api/health`, and allows only the exact origins listed in `FRONTEND_ORIGIN` (comma-separated).

In another terminal, run the frontend from the repository root:

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

The Vite development proxy sends `/api` requests to `http://localhost:5000`. `VITE_API_URL` may be set to the API origin or the full API base URL. Production defaults to the provided HTTPS Render API if it is unset; configure `VITE_API_URL=https://loomora-wear-your-story.onrender.com/api` in Vercel's Production environment and redeploy so the deployed build explicitly targets the backend.

For Render, set the backend `FRONTEND_ORIGIN` to the exact deployed frontend origin (plus any local origins you still need). The canonical Vercel origin is also included by the backend CORS configuration. Keep the existing `JWT_SECRET` unchanged when deploying auth code; never copy it to Vercel or frontend files. Set `DATABASE_PATH` to a file on an attached persistent disk only after verifying/migrating the existing database; SQLite on Render's default ephemeral filesystem is not persistent across service replacement or restart. Schema initialization does not delete existing records.

For the Render Node service, keep the repository root as the service root (the backend seeds the catalog from `src/data/products.js`), use `npm --prefix backend ci` as the build command and `npm --prefix backend start` as the start command, and set the health-check path to `/api/health`. For a separate Render static frontend, use `npm ci` and `npm run build`, publish `dist`, and configure `VITE_API_URL` in its build environment before deploying. Add that site's exact `https://...onrender.com` origin to the backend's `FRONTEND_ORIGIN`.

Authentication endpoints are `POST /api/auth/register` and `POST /api/auth/login`. They return a short-lived configured JWT and only public user fields. The browser stores the bearer token in local storage to preserve sign-in across refreshes; logout removes it locally, and the token remains valid until expiration. Backend tests can be run with `cd backend; npm test`; frontend lint/build can be run from the repository root with `npm run lint` and `npm run build`.

## Approved deployment workflow

Saving files in VS Code does not commit or deploy them. Use **Terminal → Run Task → Loomora: verify changes** for lint, backend tests, a production frontend build, and a high-confidence scan of tracked diffs. To publish, use **Terminal → Run Task → Loomora: approve, commit and push main**. It accepts only the `main` branch and this repository's `origin`, asks for the exact paths to stage (or an explicit `ALL`), blocks sensitive file types and detected secret patterns, reruns checks, fetches `origin/main`, and requires the exact approvals `COMMIT` and `PUSH`. It never force-pushes. Declining `PUSH` leaves the approved commit local. After a push, it can report GitHub CI/Vercel statuses; if Render does not publish a GitHub status, the task says so rather than claiming success.

The tasks are implemented by `scripts/publish-main.ps1` and `.vscode/tasks.json`. GitHub Actions runs the single `CI` workflow on pull requests and pushes to `main`, checking the frontend lint/build and backend tests. The local publish task runs these checks before pushing; a manual push that bypasses the task is not pre-tested by it.

The repository's remote is `origin` and the production branch is `main`. GitHub currently reports a successful Vercel deployment status for the current `main` commit. The Vercel project's production-branch setting is external to this repository and must remain `main`. I could not verify the Render service's Git repository/branch or Auto-Deploy setting from repository metadata; no Render deployment status was present in GitHub. In the existing Render service (do not create a second service), verify that it is connected to this repository, deploys branch `main` automatically on commit, and uses the repository root with `npm --prefix backend ci` / `npm --prefix backend start`. The backend must keep access to `src/data/products.js`. Production variables and the SQLite disk are managed in Render/Vercel settings and are not changed by this workflow.

The publish task's secret checks are safeguards, not a substitute for review. `.env` files, SQLite/database files, private-key formats, credential JSON, and `.vercel` metadata are ignored or blocked from staging; never put production secrets in the repository. The task only stages the paths you select and does not deploy unfinished work.

Vercel serves the React single-page app through `vercel.json`, so direct visits and refreshes on client routes such as `/login` resolve to the app entry point.
