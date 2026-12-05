# ChurnIQ — AI-Powered Customer Churn Intelligence

**Predict churn. Understand why. Retain customers.**

ChurnIQ is an AI-powered customer intelligence and retention platform designed to help businesses identify customers at risk of leaving, understand the factors influencing churn, and support data-driven retention decisions.

The platform combines machine learning, explainable AI, customer analytics, and retention intelligence in a unified dashboard.

## Key Features

- **Customer Intelligence:** Explore customer profiles, demographics, subscriptions, and service information.
- **Churn Prediction:** Predict customer churn probability using trained machine learning models.
- **Explainable AI:** Understand the factors contributing to individual churn predictions using SHAP.
- **Customer Segmentation:** Organize customers by churn risk levels.
- **Retention Intelligence:** Generate actionable retention recommendations based on customer risk and behavior.
- **Revenue at Risk:** Estimate monthly revenue associated with high-risk customers.
- **Data Intelligence:** Upload datasets, inspect data quality, and explore customer distributions.
- **Model Observatory:** Review model versions, evaluation metrics, and dataset drift analysis.
- **User Authentication:** Role-based access for Admin and Analyst accounts.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| UI & Animation | Lucide React, Motion |
| Visualization | Recharts |
| Backend | Python, FastAPI |
| Database | PostgreSQL, Neon |
| ORM & Migrations | SQLAlchemy, Alembic |
| Machine Learning | Scikit-learn, XGBoost |
| Explainable AI | SHAP |
| Data Processing | Pandas, NumPy |
| Authentication | JWT, Argon2 |

## Architecture

```text
ChurnIQ/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── services/
│   ├── artifacts/
│   └── migrations/
│
├── frontend/
│   └── src/
│       ├── components/
│       ├── contexts/
│       ├── pages/
│       └── services/
│
├── ml/
│   ├── data/
│   ├── preprocessing/
│   ├── training/
│   ├── evaluation/
│   ├── explainability/
│   ├── retention/
│   └── monitoring/
│
├── data/
│   ├── raw/
│   └── processed/
│
├── scripts/
├── tests/
├── docs/
├── alembic.ini
├── .gitignore
└── README.md
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/yug1221/ChurnIQ.git
cd ChurnIQ
```

### 2. Backend Setup

Create and activate a Python virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install backend dependencies:

```bash
pip install -r backend/requirements.txt
```

Configure environment variables in a root `.env` file:

```env
DATABASE_URL=your_postgresql_connection_string
CHURNIQ_JWT_SECRET_KEY=your_secure_secret_key
```

Apply database migrations:

```bash
alembic upgrade head
```

Start the backend:

```bash
uvicorn backend.app.main:app --reload --port 8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application:

```text
http://localhost:5173
```

## Machine Learning Workflow

ChurnIQ's machine learning workflow includes:

1. Dataset ingestion and validation.
2. Data preprocessing and feature engineering.
3. Model training and evaluation.
4. Customer churn probability prediction.
5. Risk categorization.
6. SHAP-based prediction explainability.
7. Retention recommendation generation.
8. Dataset drift analysis.

The current telecom implementation uses the IBM Telco Customer Churn dataset.

## Model Evaluation

The initial telecom model evaluation includes:

- Logistic Regression
- Random Forest

The selected model is evaluated using:

- Accuracy
- Precision
- Recall
- F1-score
- ROC-AUC

Model evaluation results are based on a held-out test dataset and should not be interpreted as live production performance.

## Current Scope

ChurnIQ is under active development.

The current implementation focuses on telecom customer churn analysis. Future iterations aim to extend the platform to additional business domains, including e-commerce, banking, and subscription-based services.

Dataset drift analysis currently uses user-provided comparison datasets. Revenue-at-risk figures are estimates based on customer charges and predicted risk, not guaranteed financial losses.

## Security

- Password hashing using Argon2.
- JWT-based authentication.
- Admin and Analyst roles.
- Environment-based configuration.
- Sensitive environment files excluded from version control.

**Note:** The project is under development and is not yet intended for production deployment. Additional API authorization and security hardening are required before production use.

## Future Enhancements

- Multi-industry churn intelligence.
- Advanced customer lifetime value estimation.
- Automated retention campaign workflows.
- Continuous model monitoring.
- Model drift alerts and retraining workflows.
- AI-powered customer intelligence copilot.
- Advanced workspace and access management.

## Author

**Yug Bhoir**

B.Tech — Information Technology

GitHub: [@yug1221](https://github.com/yug1221)

---

*ChurnIQ — Turning customer data into retention intelligence.*
