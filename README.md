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
- **Database**: MySQL (with Prisma ORM)
- **Authentication**: JWT-based authentication

## Prerequisites

- Node.js (v18 or higher)
- npm

## Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Rudrar77/FleetFlow.git
   cd FleetFlow
   ```

2. **Install all dependencies**:
   ```bash
   npm run install-all
   ```
   
   Or manually install:
   ```bash
   npm install
   cd server && npm install
   cd ../client && npm install
   ```

3. **Set up the database**:
   The project uses MySQL. Make sure you have MySQL installed and running, then:
   ```bash
   cd server
   npx prisma migrate dev
   ```
   
   Make sure to create a MySQL database named `fleetflow` first:
   ```bash
   mysql -u root -p -e "CREATE DATABASE fleetflow;"
   ```

4. **Run the application**:
   From the root directory:
   ```bash
   npm run dev
   ```
   
   This will start both:
   - Backend server on port 3001
   - Frontend on port 5173

## Database Management

- **Update Prisma Client**:
  ```bash
  cd server
  npx prisma generate
  ```

- **View database with Prisma Studio**:
  ```bash
  cd server
  npx prisma studio
  ```

- **Reset database**:
  ```bash
  cd server
  npx prisma migrate reset
  ```

## Key Business Rules Implemented

- **Capacity Validation**: Cargo weight must not exceed vehicle capacity
- **License Compliance**: Expired licenses automatically suspend driver status
- **Vehicle Type Restrictions**: 
  - Bikes: max 50kg capacity
  - Trucks: max 50,000kg capacity
  - Vans: max 10,000kg capacity
- **Automatic Status Updates**: Maintenance logs set vehicle to "In Shop"
- **Safety Scoring**: Trip completion increases safety score, cancellation decreases it

## User Roles & Permissions

| Role | Permissions |
|------|-------------|
| **Manager** | Full fleet and driver management |
| **Dispatcher** | Create and manage trips |
| **Safety Officer** | Monitor compliance and safety metrics |
| **Financial Analyst** | Access to financial reports and analytics |

## Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Manager | manager@fleetflow.com | password123 |
| Dispatcher | dispatcher@fleetflow.com | password123 |
| Safety Officer | safety@fleetflow.com | password123 |
| Financial Analyst | analyst@fleetflow.com | password123 |

## Project Structure

```
FleetFlow/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── api.js         # API client
│   │   ├── App.jsx        # Main app component
│   │   └── main.jsx       # App entry point
│   └── package.json
├── server/                # Express backend
│   ├── prisma/            # Database schema and migrations
│   │   └── schema.prisma  # Database schema
│   ├── index.js           # Server entry point
│   └── package.json
├── package.json           # Root package with scripts
└── README.md
```

## License

This project is for demonstration purposes.
