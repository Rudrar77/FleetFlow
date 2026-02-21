# FleetFlow: Modular Fleet & Logistics Management System

FleetFlow is a centralized, rule-based digital hub that replaces inefficient manual logbooks with a comprehensive fleet and logistics management platform. The system optimizes the lifecycle of a delivery fleet, monitors driver safety, and tracks financial performance.

## Features

- **Role-Based Access Control**: Different user roles (Manager, Dispatcher, Safety Officer, Financial Analyst)
- **Vehicle Registry**: Manage fleet assets with capacity tracking and status updates
- **Trip Dispatcher**: Create and manage trips with validation rules
- **Maintenance Tracking**: Schedule and track vehicle maintenance
- **Fuel & Expense Logging**: Track fuel consumption and operational costs
- **Driver Management**: Monitor driver performance and license compliance
- **Analytics & Reporting**: Visualize fleet performance and financial metrics

## Tech Stack

- **Frontend**: React.js with Vite
- **Backend**: Node.js with Express
- **Database**: SQLite (with Prisma ORM)
- **Authentication**: JWT-based

## Installation & Setup

1. **Install Dependencies**:
   ```bash
   npm install
   cd server && npm install
   cd ../client && npm install
   ```

2. **Run the Application**:
   ```bash
   npm run dev
   ```
   This will start both the backend server (port 3001) and frontend (port 5173+).

## Database Migration

If you need to make schema changes, run:
```bash
cd server
npx prisma migrate dev
```

## Key Business Rules Implemented

- **Capacity Validation**: Cargo weight must not exceed vehicle capacity
- **License Compliance**: Expired licenses automatically suspend driver status
- **Vehicle Type Restrictions**: Bikes max 50kg, Trucks max 50,000kg, Vans max 10,000kg
- **Automatic Status Updates**: Maintenance logs set vehicle to "In Shop"
- **Safety Scoring**: Trip completion increases safety score, cancellation decreases it

## User Roles & Permissions

- **Manager**: Full fleet and driver management
- **Dispatcher**: Create and manage trips
- **Safety Officer**: Monitor compliance and safety metrics
- **Financial Analyst**: Access to financial reports and analytics

## Demo Credentials

- Manager: manager@fleetflow.com / password123
- Dispatcher: dispatcher@fleetflow.com / password123
- Safety Officer: safety@fleetflow.com / password123
- Financial Analyst: analyst@fleetflow.com / password123