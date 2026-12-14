# SpareIQ AI — Intelligent Spare Parts Demand & Maintenance Prioritization Platform

Full-stack manufacturing operations & ML intelligence platform built with **React + Vite + Tailwind CSS + Recharts + Framer Motion**, **Java 17 + Spring Boot + Spring Security (JWT) + Apache POI + PostgreSQL**, a **Python FastAPI + Scikit-learn + XGBoost + Joblib ML Engine**, and a **local Ollama RAG AI Assistant**.

## Prerequisites
- Java 17 (`JAVA_HOME=C:\Program Files\Java\jdk-17`)
- Apache Maven 3.9+
- Node.js 18+ & npm
- Python 3.11+ (tested on 3.14)
- PostgreSQL running on `localhost:5432`
- Ollama running locally on `http://127.0.0.1:11434` (with `llama3.2:3b` or any pulled model)

## 1. PostgreSQL Setup
Create the `spareiq` database:
```sql
CREATE DATABASE spareiq;
```
Set your PostgreSQL password environment variable before starting the backend (defaults to `postgres` if omitted):
```powershell
$env:DB_PASSWORD="your_postgres_password"
```

## 2. Start the Python FastAPI ML Engine (Port 8001)
```powershell
cd "d:\tcs hackathon\ml-service"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```
*(To create the venv from scratch: `python -m venv .venv`, then `.\.venv\Scripts\python.exe -m pip install -r requirements.txt`.)*

## 3. Start the Spring Boot Backend (Port 8080)
```powershell
cd "d:\tcs hackathon\backend"
mvn spring-boot:run
```
On boot, Spring Boot creates/updates all PostgreSQL tables (including `ml_datasets`, `ml_training_jobs`, `ml_models`, `ml_model_metrics`, `ml_model_features`, `ml_predictions`, `ml_prediction_history`, `ml_user_preferences`), seeds demo accounts (`admin` / `Admin@123`, `engineer` / `Engineer@123`), and auto-imports `data/spareiq_sample_dataset.xlsx`.

## 4. Start the React Frontend (Port 5173)
```powershell
cd "d:\tcs hackathon\frontend"
npm install
npm run dev
```
Open `http://localhost:5173`.
