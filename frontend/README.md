
# ChurnIQ Frontend

The frontend application for **ChurnIQ — AI-Powered Customer Churn Intelligence & Retention Platform**.

Built using React, TypeScript, Vite and Tailwind CSS.

## Features

- Interactive customer intelligence dashboard
- Customer analytics and visualization
- Customer directory and 360° profiles
- Churn prediction interface
- Explainable AI visualizations
- Retention management interface
- Model Observatory and drift analysis
- Authentication and protected dashboard routes
- Account profile management
- Responsive dark-themed interface

## Technology Stack

| Technology | Purpose |
|---|---|
| React | UI development |
| TypeScript | Type safety |
| Vite | Development server and build tool |
| Tailwind CSS | Styling |
| Recharts | Data visualization |
| Lucide React | Icons |
| Motion | UI animations |
| Axios | API communication |
| React Router | Navigation |

## Project Structure

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── dashboard/
│   │   └── layout/
│   ├── context/
│   ├── pages/
│   ├── services/
│   ├── App.tsx
│   ├── App.css
│   ├── index.css
│   └── main.tsx
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

## Installation

### 1. Navigate to the frontend directory

```bash
cd frontend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start development server

```bash
npm run dev
```

Open:

http://localhost:5173

## Production Build

Create a production build:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Backend Connection

The frontend communicates with the ChurnIQ FastAPI backend.

Default local API:

```text
http://127.0.0.1:8000
```

Backend API documentation:

http://127.0.0.1:8000/docs

## Development Status

The frontend is actively being developed alongside the ChurnIQ backend and machine learning services.

---

Part of the ChurnIQ project.

**Author:** Yug Bhoir  
**GitHub:** https://github.com/yug1221
