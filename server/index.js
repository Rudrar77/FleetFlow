const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');

const app = express();
const prisma = new PrismaClient();
const JWT_SECRET = 'fleetflow-secret-key-2024';

app.use(cors());
app.use(express.json());

// Auth Middleware
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// Role check middleware
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    next();
  };
};

// Permission helpers based on roles
const canManageVehicles = (role) => role === 'Manager';
const canCreateTrips = (role) => role === 'Dispatcher' || role === 'Manager';
const canDispatchTrips = (role) => role === 'Dispatcher' || role === 'Manager';
const canManageDrivers = (role) => role === 'Manager' || role === 'SafetyOfficer';
const canViewCompliance = (role) => role === 'SafetyOfficer' || role === 'Manager';
const canManageMaintenance = (role) => role === 'Manager';
const canViewFuel = (role) => role === 'Manager' || role === 'FinancialAnalyst' || role === 'Dispatcher';
const canAddFuel = (role) => role === 'Manager' || role === 'Dispatcher';
const canViewAnalytics = (role) => true; // All roles can view analytics
const canExportReports = (role) => role === 'Manager' || role === 'FinancialAnalyst';

// Response helper
const success = (data = {}, message = '') => ({ success: true, data, message });

// ============ AUTH ROUTES ============

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword, role: role || 'Manager' }
    });
    res.json(success({ id: user.id, email: user.email, role: user.role }, 'User registered'));
  } catch (err) {
    res.status(400).json({ success: false, message: 'Email already exists' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.json(success({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } }));
  } catch (err) {
    res.status(500).json({ success: false, message: 'Login failed' });
  }
});

// Get current user
app.get('/api/auth/me', authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.json(success({ id: user.id, name: user.name, email: user.email, role: user.role }));
});

// ============ VEHICLES ROUTES ============

// Get all vehicles with filters
app.get('/api/vehicles', authenticate, async (req, res) => {
  const { type, status, region } = req.query;
  const where = {};
  if (type) where.type = type;
  if (status) where.status = status;
  if (region) where.region = region;
  
  const vehicles = await prisma.vehicle.findMany({ 
    where,
    orderBy: { createdAt: 'desc' }
  });
  res.json(success(vehicles));
});

// Get single vehicle
app.get('/api/vehicles/:id', authenticate, async (req, res) => {
  const vehicle = await prisma.vehicle.findUnique({ where: { id: req.params.id } });
  if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });
  res.json(success(vehicle));
});

// Create vehicle - Only Manager can create
app.post('/api/vehicles', authenticate, async (req, res) => {
  if (!canManageVehicles(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Fleet Managers can add vehicles' });
  }
  try {
    const schema = z.object({
      name: z.string().min(1),
      model: z.string().min(1),
      licensePlate: z.string().min(1),
      type: z.enum(['Truck', 'Van', 'Bike']),
      maxCapacityKg: z.number().positive(),
      currentOdometerKm: z.number().default(0),
      acquisitionCost: z.number().default(0),
      region: z.string().min(1)
    });
    const data = schema.parse(req.body);
    
    // Validate max capacity based on vehicle type - Indian delivery standards
    if (data.type === 'Bike' && data.maxCapacityKg > 30) {
      return res.status(400).json({ 
        success: false, 
        message: 'Bike max capacity cannot exceed 30kg' 
      });
    }
    if (data.type === 'Truck' && data.maxCapacityKg > 200) {
      return res.status(400).json({ 
        success: false, 
        message: 'Truck max capacity cannot exceed 200kg' 
      });
    }
    if (data.type === 'Van' && data.maxCapacityKg > 70) {
      return res.status(400).json({ 
        success: false, 
        message: 'Van max capacity cannot exceed 70kg' 
      });
    }
    
    const vehicle = await prisma.vehicle.create({ data });
    res.json(success(vehicle, 'Vehicle created'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.errors?.[0]?.message || 'Validation failed' });
  }
});

// Update vehicle - Only Manager can update
app.put('/api/vehicles/:id', authenticate, async (req, res) => {
  if (!canManageVehicles(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Fleet Managers can update vehicles' });
  }
  try {
    const schema = z.object({
      name: z.string().min(1).optional(),
      model: z.string().min(1).optional(),
      licensePlate: z.string().min(1).optional(),
      type: z.enum(['Truck', 'Van', 'Bike']).optional(),
      maxCapacityKg: z.number().positive().optional(),
      currentOdometerKm: z.number().optional(),
      acquisitionCost: z.number().optional(),
      region: z.string().min(1).optional(),
      status: z.enum(['Available', 'OnTrip', 'InShop', 'Retired']).optional()
    });
    const data = schema.parse(req.body);
    
    // If updating both type and maxCapacityKg, validate them together - Indian delivery standards
    if (data.type && data.maxCapacityKg !== undefined) {
      if (data.type === 'Bike' && data.maxCapacityKg > 30) {
        return res.status(400).json({ 
          success: false, 
          message: 'Bike max capacity cannot exceed 30kg' 
        });
      }
      if (data.type === 'Truck' && data.maxCapacityKg > 200) {
        return res.status(400).json({ 
          success: false, 
          message: 'Truck max capacity cannot exceed 200kg' 
        });
      }
      if (data.type === 'Van' && data.maxCapacityKg > 70) {
        return res.status(400).json({ 
          success: false, 
          message: 'Van max capacity cannot exceed 70kg' 
        });
      }
    } else if (data.type && !data.maxCapacityKg) {
      // If only updating type, get the existing maxCapacityKg to validate
      const existingVehicle = await prisma.vehicle.findUnique({ where: { id: req.params.id } });
      if (existingVehicle) {
        if (data.type === 'Bike' && existingVehicle.maxCapacityKg > 30) {
          return res.status(400).json({ 
            success: false, 
            message: 'Bike max capacity cannot exceed 30kg' 
          });
        }
        if (data.type === 'Truck' && existingVehicle.maxCapacityKg > 200) {
          return res.status(400).json({ 
            success: false, 
            message: 'Truck max capacity cannot exceed 200kg' 
          });
        }
        if (data.type === 'Van' && existingVehicle.maxCapacityKg > 70) {
          return res.status(400).json({ 
            success: false, 
            message: 'Van max capacity cannot exceed 70kg' 
          });
        }
      }
    } else if (!data.type && data.maxCapacityKg) {
      // If only updating maxCapacityKg, get the existing type to validate
      const existingVehicle = await prisma.vehicle.findUnique({ where: { id: req.params.id } });
      if (existingVehicle) {
        if (existingVehicle.type === 'Bike' && data.maxCapacityKg > 30) {
          return res.status(400).json({ 
            success: false, 
            message: 'Bike max capacity cannot exceed 30kg' 
          });
        }
        if (existingVehicle.type === 'Truck' && data.maxCapacityKg > 200) {
          return res.status(400).json({ 
            success: false, 
            message: 'Truck max capacity cannot exceed 200kg' 
          });
        }
        if (existingVehicle.type === 'Van' && data.maxCapacityKg > 70) {
          return res.status(400).json({ 
            success: false, 
            message: 'Van max capacity cannot exceed 70kg' 
          });
        }
      }
    }
    
    const vehicle = await prisma.vehicle.update({ where: { id: req.params.id }, data });
    res.json(success(vehicle, 'Vehicle updated'));
  } catch (err) {
    res.status(400).json({ success: false, message: 'Update failed' });
  }
});

// Delete (soft delete) vehicle - set to Retired - Only Manager can delete
app.delete('/api/vehicles/:id', authenticate, async (req, res) => {
  if (!canManageVehicles(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Fleet Managers can retire vehicles' });
  }
  const vehicle = await prisma.vehicle.update({
    where: { id: req.params.id },
    data: { status: 'Retired' }
  });
  res.json(success(vehicle, 'Vehicle retired'));
});

// ============ DRIVERS ROUTES ============

// Get all drivers
app.get('/api/drivers', authenticate, async (req, res) => {
  const drivers = await prisma.driver.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(success(drivers));
});

// Get available drivers (OnDuty with valid non-expired licenses)
app.get('/api/drivers/available', authenticate, async (req, res) => {
  const now = new Date();
  const drivers = await prisma.driver.findMany({
    where: {
      status: 'OnDuty',
      licenseExpiryDate: { gte: now }
    }
  });
  res.json(success(drivers));
});

// Get single driver
app.get('/api/drivers/:id', authenticate, async (req, res) => {
  const driver = await prisma.driver.findUnique({ 
    where: { id: req.params.id },
    include: { trips: true }
  });
  if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });
  res.json(success(driver));
});

// Create driver - Only Manager and Safety Officer can create
app.post('/api/drivers', authenticate, async (req, res) => {
  if (!canManageDrivers(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Managers and Safety Officers can add drivers' });
  }
  try {
    const schema = z.object({
      name: z.string().min(1),
      email: z.string().email(),
      phone: z.string().min(1),
      licenseNumber: z.string().min(1),
      licenseCategory: z.string().min(1),
      licenseExpiryDate: z.string(),
      status: z.enum(['OnDuty', 'OffDuty', 'Suspended']).default('OnDuty')
    });
    const data = schema.parse(req.body);
    data.licenseExpiryDate = new Date(data.licenseExpiryDate);
    const driver = await prisma.driver.create({ data });
    res.json(success(driver, 'Driver created'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.errors?.[0]?.message || 'Validation failed' });
  }
});

// Update driver - Only Manager and Safety Officer can update
app.put('/api/drivers/:id', authenticate, async (req, res) => {
  if (!canManageDrivers(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Managers and Safety Officers can update drivers' });
  }
  try {
    const schema = z.object({
      name: z.string().min(1).optional(),
      email: z.string().email().optional(),
      phone: z.string().min(1).optional(),
      licenseNumber: z.string().min(1).optional(),
      licenseCategory: z.string().min(1).optional(),
      licenseExpiryDate: z.string().optional(),
      status: z.enum(['OnDuty', 'OffDuty', 'Suspended']).optional(),
      safetyScore: z.number().min(0).max(100).optional()
    });
    const data = schema.parse(req.body);
    if (data.licenseExpiryDate) {
      data.licenseExpiryDate = new Date(data.licenseExpiryDate);
      
      // Check if license is expired and update status accordingly
      const now = new Date();
      if (data.licenseExpiryDate < now) {
        // If license is expired, ensure the driver is suspended
        data.status = 'Suspended';
      }
    }
    const driver = await prisma.driver.update({ where: { id: req.params.id }, data });
    res.json(success(driver, 'Driver updated'));
  } catch (err) {
    res.status(400).json({ success: false, message: 'Update failed' });
  }
});

// ============ TRIPS ROUTES ============

// Get all trips
app.get('/api/trips', authenticate, async (req, res) => {
  const trips = await prisma.trip.findMany({
    include: { vehicle: true, driver: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(success(trips));
});

// Get single trip
app.get('/api/trips/:id', authenticate, async (req, res) => {
  const trip = await prisma.trip.findUnique({
    where: { id: req.params.id },
    include: { vehicle: true, driver: true }
  });
  if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
  res.json(success(trip));
});

// Create trip (Draft) - Only Dispatcher and Manager can create
app.post('/api/trips', authenticate, async (req, res) => {
  if (!canCreateTrips(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Dispatchers and Managers can create trips' });
  }
  try {
    const schema = z.object({
      vehicleId: z.string().uuid(),
      driverId: z.string().uuid(),
      origin: z.string().min(1),
      destination: z.string().min(1),
      cargoWeightKg: z.number().positive(),
      estimatedFuelCost: z.number().default(0),
      revenue: z.number().default(0),
      distanceKm: z.number().optional()
    });
    const data = schema.parse(req.body);
    
    // Get vehicle details
    const vehicle = await prisma.vehicle.findUnique({ where: { id: data.vehicleId } });
    if (!vehicle) {
      return res.status(400).json({ success: false, message: 'Vehicle not found' });
    }
    
    // Validate cargo weight against vehicle capacity
    if (data.cargoWeightKg > vehicle.maxCapacityKg) {
      return res.status(400).json({ 
        success: false, 
        message: `Cargo weight (${data.cargoWeightKg}kg) exceeds vehicle capacity of ${vehicle.maxCapacityKg}kg` 
      });
    }
    
    // Validate driver license expiry
    const driver = await prisma.driver.findUnique({ where: { id: data.driverId } });
    if (!driver) {
      return res.status(400).json({ success: false, message: 'Driver not found' });
    }
    if (new Date(driver.licenseExpiryDate) < new Date()) {
      return res.status(400).json({ 
        success: false, 
        message: `Driver license expired on ${new Date(driver.licenseExpiryDate).toLocaleDateString()}` 
      });
    }
    
    // Validate driver has valid license for vehicle type
    const vehicleLicenseMap = {
      'Bike': ['Bike', 'CDL', 'All'],
      'Van': ['Van', 'CDL', 'All'],
      'Truck': ['Truck', 'CDL', 'All']
    };
    const allowedCategories = vehicleLicenseMap[vehicle.type] || ['CDL', 'All'];
    if (!allowedCategories.includes(driver.licenseCategory) && driver.licenseCategory !== 'All') {
      return res.status(400).json({ 
        success: false, 
        message: `Driver license category '${driver.licenseCategory}' is not valid for ${vehicle.type}` 
      });
    }
    
    const trip = await prisma.trip.create({
      data: {
        vehicleId: data.vehicleId,
        driverId: data.driverId,
        origin: data.origin,
        destination: data.destination,
        cargoWeightKg: data.cargoWeightKg,
        estimatedFuelCost: data.estimatedFuelCost,
        revenue: data.revenue,
        startOdometer: vehicle.currentOdometerKm
      },
      include: { vehicle: true, driver: true }
    });
    res.json(success(trip, 'Trip created'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.errors?.[0]?.message || 'Validation failed' });
  }
});

// Dispatch trip - Only Dispatcher and Manager can dispatch
app.put('/api/trips/:id/dispatch', authenticate, async (req, res) => {
  if (!canDispatchTrips(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Dispatchers and Managers can dispatch trips' });
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: req.params.id } });
      if (!trip) throw new Error('Trip not found');
      
      // Update vehicle to OnTrip
      await tx.vehicle.update({
        where: { id: trip.vehicleId },
        data: { status: 'OnTrip' }
      });
      
      // Update trip to Dispatched
      const updatedTrip = await tx.trip.update({
        where: { id: req.params.id },
        data: { 
          status: 'Dispatched',
          dispatchedAt: new Date()
        },
        include: { vehicle: true, driver: true }
      });
      
      return updatedTrip;
    });
    res.json(success(result, 'Trip dispatched'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Complete trip - Only Dispatcher and Manager can complete trips
app.put('/api/trips/:id/complete', authenticate, async (req, res) => {
  if (!canDispatchTrips(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Dispatchers and Managers can complete trips' });
  }
  try {
    const { endOdometer } = req.body;
    const result = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: req.params.id } });
      if (!trip) throw new Error('Trip not found');
      
      // Update vehicle status and odometer
      await tx.vehicle.update({
        where: { id: trip.vehicleId },
        data: { 
          status: 'Available',
          currentOdometerKm: endOdometer || trip.endOdometer || trip.startOdometer
        }
      });
      
      // Increase safety score by 2 for completed trip (cap at 100)
      const driver = await tx.driver.findUnique({ where: { id: trip.driverId } });
      const newScore = Math.min(100, (driver?.safetyScore || 100) + 2);
      await tx.driver.update({
        where: { id: trip.driverId },
        data: { status: 'OnDuty', safetyScore: newScore }
      });
      
      // Update trip to Completed
      const updatedTrip = await tx.trip.update({
        where: { id: req.params.id },
        data: { 
          status: 'Completed',
          completedAt: new Date(),
          endOdometer: endOdometer
        },
        include: { vehicle: true, driver: true }
      });
      
      return updatedTrip;
    });
    res.json(success(result, 'Trip completed'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Cancel trip - Only Dispatcher and Manager can cancel trips
app.put('/api/trips/:id/cancel', authenticate, async (req, res) => {
  if (!canDispatchTrips(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Dispatchers and Managers can cancel trips' });
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: req.params.id } });
      if (!trip) throw new Error('Trip not found');
      
      // Only revert if currently dispatched
      if (trip.status === 'Dispatched') {
        // Update vehicle to Available
        await tx.vehicle.update({
          where: { id: trip.vehicleId },
          data: { status: 'Available' }
        });
        
        // Decrease safety score by 10 for cancelled trip (floor at 0)
        const driver = await tx.driver.findUnique({ where: { id: trip.driverId } });
        const newScore = Math.max(0, (driver?.safetyScore || 100) - 10);
        await tx.driver.update({
          where: { id: trip.driverId },
          data: { status: 'OnDuty', safetyScore: newScore }
        });
      }
      
      // Update trip to Cancelled
      const updatedTrip = await tx.trip.update({
        where: { id: req.params.id },
        data: { status: 'Cancelled' },
        include: { vehicle: true, driver: true }
      });
      
      return updatedTrip;
    });
    res.json(success(result, 'Trip cancelled'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ============ MAINTENANCE ROUTES ============

// Get all maintenance logs
app.get('/api/maintenance', authenticate, async (req, res) => {
  const logs = await prisma.maintenanceLog.findMany({
    include: { vehicle: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(success(logs));
});

// Create maintenance log - Only Manager can create maintenance
app.post('/api/maintenance', authenticate, async (req, res) => {
  if (!canManageMaintenance(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Fleet Managers can create maintenance schedules' });
  }
  try {
    const schema = z.object({
      vehicleId: z.string().uuid(),
      depotOrGarage: z.string().min(1),
      type: z.string().min(1),
      description: z.string().min(1),
      cost: z.number().positive(),
      serviceDate: z.string()
    });
    const data = schema.parse(req.body);
    data.serviceDate = new Date(data.serviceDate);
    
    const result = await prisma.$transaction(async (tx) => {
      // Set vehicle to InShop
      await tx.vehicle.update({
        where: { id: data.vehicleId },
        data: { status: 'InShop' }
      });
      
      // Create maintenance log
      const log = await tx.maintenanceLog.create({
        data,
        include: { vehicle: true }
      });
      
      return log;
    });
    
    res.json(success(result, 'Maintenance log created'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.errors?.[0]?.message || 'Validation failed' });
  }
});

// Complete maintenance log - revert vehicle to Available
app.put('/api/maintenance/:id/complete', authenticate, async (req, res) => {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const log = await tx.maintenanceLog.findUnique({ where: { id: req.params.id } });
      if (!log) throw new Error('Maintenance log not found');
      
      // Update vehicle to Available
      await tx.vehicle.update({
        where: { id: log.vehicleId },
        data: { status: 'Available' }
      });
      
      // Update maintenance log
      const updatedLog = await tx.maintenanceLog.update({
        where: { id: req.params.id },
        data: { status: 'Completed', completedAt: new Date() },
        include: { vehicle: true }
      });
      
      return updatedLog;
    });
    res.json(success(result, 'Maintenance completed'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ============ FUEL/EXPENSE ROUTES ============

// Get fuel logs by vehicle
app.get('/api/fuel/:vehicleId', authenticate, async (req, res) => {
  const logs = await prisma.fuelLog.findMany({
    where: { vehicleId: req.params.vehicleId },
    include: { driver: true, trip: true },
    orderBy: { fuelDate: 'desc' }
  });
  res.json(success(logs));
});

// Get all fuel logs
app.get('/api/fuel', authenticate, async (req, res) => {
  const logs = await prisma.fuelLog.findMany({
    include: { vehicle: true, driver: true, trip: true },
    orderBy: { fuelDate: 'desc' }
  });
  res.json(success(logs));
});

// Create fuel log - Only Manager and Dispatcher can add fuel
app.post('/api/fuel', authenticate, async (req, res) => {
  if (!canAddFuel(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Only Managers and Dispatchers can add fuel logs' });
  }
  try {
    const schema = z.object({
      vehicleId: z.string().uuid(),
      tripId: z.string().uuid().optional(),
      driverId: z.string().uuid().optional(),
      liters: z.number().positive(),
      costPerLiter: z.number().positive(),
      distanceKm: z.number().optional(),
      hoursLogged: z.number().optional(),
      maxRevenue: z.number().default(0),
      fuelDate: z.string().optional()
    });
    const data = schema.parse(req.body);
    data.totalCost = data.liters * data.costPerLiter;
    if (data.fuelDate) data.fuelDate = new Date(data.fuelDate);
    
    const log = await prisma.fuelLog.create({
      data,
      include: { vehicle: true, driver: true }
    });
    res.json(success(log, 'Fuel log created'));
  } catch (err) {
    res.status(400).json({ success: false, message: err.errors?.[0]?.message || 'Validation failed' });
  }
});

// ============ ANALYTICS ROUTES ============

// Get summary KPIs
app.get('/api/analytics/summary', authenticate, async (req, res) => {
  const now = new Date();
  
  // Active Fleet (On Trip)
  const activeFleet = await prisma.vehicle.count({ where: { status: 'OnTrip' } });
  
  // Maintenance Alert (In Shop)
  const maintenanceAlerts = await prisma.vehicle.count({ where: { status: 'InShop' } });
  
  // Pending Cargo (Draft trips)
  const pendingCargo = await prisma.trip.count({ where: { status: 'Draft' } });
  
  // Total Fuel Cost
  const fuelCosts = await prisma.fuelLog.aggregate({ _sum: { totalCost: true } });
  const totalFuelCost = fuelCosts._sum.totalCost || 0;
  
  // Total Revenue
  const revenues = await prisma.trip.aggregate({ 
    where: { status: 'Completed' },
    _sum: { revenue: true } 
  });
  const totalRevenue = revenues._sum.revenue || 0;
  
  // Fleet ROI
  const totalVehicles = await prisma.vehicle.count();
  const fleetROI = totalVehicles > 0 ? ((totalRevenue - totalFuelCost) / totalVehicles * 100) : 0;
  
  // Utilization Rate
  const availableFleet = await prisma.vehicle.count({ 
    where: { status: { in: ['Available', 'OnTrip'] }, status: { not: 'Retired' } } 
  });
  const utilizationRate = totalVehicles > 0 ? (availableFleet / totalVehicles * 100) : 0;
  
  // Safety Officer Metrics
  const expiredLicenses = await prisma.driver.count({ 
    where: { licenseExpiryDate: { lt: now } } 
  });
  
  const totalDrivers = await prisma.driver.count();
  
  const availableDrivers = await prisma.driver.count({ 
    where: { 
      status: 'OnDuty',
      licenseExpiryDate: { gte: now }
    } 
  });
  
  const avgSafetyScore = await prisma.driver.aggregate({
    _avg: { safetyScore: true }
  });
  
  const tripsCompleted = await prisma.trip.count({
    where: { status: 'Completed' }
  });
  
  const tripsInProgress = await prisma.trip.count({
    where: { status: 'Dispatched' }
  });
  
  res.json(success({
    activeFleet,
    maintenanceAlerts,
    pendingCargo,
    totalFuelCost,
    totalRevenue,
    fleetROI,
    utilizationRate,
    totalVehicles,
    expiredLicenses,
    totalDrivers,
    availableDrivers,
    avgSafetyScore: avgSafetyScore._avg.safetyScore || 0,
    tripsCompleted,
    tripsInProgress
  }));
});

// Get vehicle analytics
app.get('/api/analytics/vehicle/:id', authenticate, async (req, res) => {
  const vehicleId = req.params.id;
  
  const fuelLogs = await prisma.fuelLog.findMany({
    where: { vehicleId },
    orderBy: { fuelDate: 'desc' }
  });
  
  const maintenanceLogs = await prisma.maintenanceLog.findMany({
    where: { vehicleId },
    orderBy: { serviceDate: 'desc' }
  });
  
  const trips = await prisma.trip.findMany({
    where: { vehicleId, status: 'Completed' }
  });
  
  const totalFuelCost = fuelLogs.reduce((sum, log) => sum + log.totalCost, 0);
  const totalMaintenanceCost = maintenanceLogs.reduce((sum, log) => sum + log.cost, 0);
  const totalRevenue = trips.reduce((sum, trip) => sum + trip.revenue, 0);
  const totalDistance = trips.reduce((sum, trip) => sum + ((trip.endOdometer || 0) - (trip.startOdometer || 0)), 0);
  
  // Fuel efficiency (km/L)
  const totalLiters = fuelLogs.reduce((sum, log) => sum + log.liters, 0);
  const fuelEfficiency = totalLiters > 0 ? totalDistance / totalLiters : 0;
  
  // ROI calculation: (Revenue - (Maintenance + Fuel)) / Acquisition Cost
  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  const roi = vehicle && vehicle.acquisitionCost > 0 ? 
    ((totalRevenue - totalFuelCost - totalMaintenanceCost) / vehicle.acquisitionCost * 100) : 0;
  
  res.json(success({
    fuelLogs,
    maintenanceLogs,
    trips,
    totalFuelCost,
    totalMaintenanceCost,
    totalRevenue,
    totalDistance,
    fuelEfficiency,
    roi
  }));
});

// Get monthly report
app.get('/api/analytics/report', authenticate, async (req, res) => {
  const { year, month } = req.query;
  const startDate = new Date(year || new Date().getFullYear(), (month || new Date().getMonth()) - 1, 1);
  const endDate = new Date(year || new Date().getFullYear(), month || new Date().getMonth(), 0);
  
  const trips = await prisma.trip.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate }
    }
  });
  
  const fuelLogs = await prisma.fuelLog.findMany({
    where: {
      fuelDate: { gte: startDate, lte: endDate }
    }
  });
  
  const maintenanceLogs = await prisma.maintenanceLog.findMany({
    where: {
      serviceDate: { gte: startDate, lte: endDate }
    }
  });
  
  const revenue = trips.filter(t => t.status === 'Completed').reduce((sum, t) => sum + t.revenue, 0);
  const fuelCost = fuelLogs.reduce((sum, f) => sum + f.totalCost, 0);
  const maintenanceCost = maintenanceLogs.reduce((sum, m) => sum + m.cost, 0);
  const netProfit = revenue - fuelCost - maintenanceCost;
  
  res.json(success({
    month: (month || new Date().getMonth()) - 1,
    year: year || new Date().getFullYear(),
    revenue,
    fuelCost,
    maintenanceCost,
    netProfit,
    tripCount: trips.length,
    completedTrips: trips.filter(t => t.status === 'Completed').length
  }));
});

// Get all monthly reports for export
app.get('/api/analytics/reports/all', authenticate, async (req, res) => {
  const reports = [];
  const now = new Date();
  
  for (let i = 0; i < 12; i++) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const startDate = new Date(date.getFullYear(), date.getMonth(), 1);
    const endDate = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    
    const trips = await prisma.trip.findMany({
      where: { createdAt: { gte: startDate, lte: endDate } }
    });
    
    const fuelLogs = await prisma.fuelLog.findMany({
      where: { fuelDate: { gte: startDate, lte: endDate } }
    });
    
    const maintenanceLogs = await prisma.maintenanceLog.findMany({
      where: { serviceDate: { gte: startDate, lte: endDate } }
    });
    
    const revenue = trips.filter(t => t.status === 'Completed').reduce((sum, t) => sum + t.revenue, 0);
    const fuelCost = fuelLogs.reduce((sum, f) => sum + f.totalCost, 0);
    const maintenanceCost = maintenanceLogs.reduce((sum, m) => sum + m.cost, 0);
    
    reports.push({
      month: startDate.toLocaleString('default', { month: 'long' }),
      year: startDate.getFullYear(),
      revenue,
      fuelCost,
      maintenanceCost,
      netProfit: revenue - fuelCost - maintenanceCost
    });
  }
  
  res.json(success(reports));
});

// ============ SEED DATA ============

app.get('/api/seed', async (req, res) => {
  try {
    // Clear existing data
    await prisma.fuelLog.deleteMany();
    await prisma.maintenanceLog.deleteMany();
    await prisma.trip.deleteMany();
    await prisma.vehicle.deleteMany();
    await prisma.driver.deleteMany();
    await prisma.user.deleteMany();
    
    // Create users - including Safety Officer
    const hashedPassword = await bcrypt.hash('password123', 10);
    await prisma.user.create({
      data: { name: 'Manager User', email: 'manager@fleetflow.com', password: hashedPassword, role: 'Manager' }
    });
    await prisma.user.create({
      data: { name: 'Dispatcher User', email: 'dispatcher@fleetflow.com', password: hashedPassword, role: 'Dispatcher' }
    });
    await prisma.user.create({
      data: { name: 'Safety Officer', email: 'safety@fleetflow.com', password: hashedPassword, role: 'SafetyOfficer' }
    });
    await prisma.user.create({
      data: { name: 'Analyst User', email: 'analyst@fleetflow.com', password: hashedPassword, role: 'FinancialAnalyst' }
    });
    
    // Create vehicles with realistic capacities (Indian delivery standards)
    const v1 = await prisma.vehicle.create({
      data: { name: 'Mu 00', model: '2019', licensePlate: 'ABC-1234', type: 'Van', maxCapacityKg: 60, currentOdometerKm: 84000, status: 'Available', region: 'North', acquisitionCost: 250000 }
    });
    const v2 = await prisma.vehicle.create({
      data: { name: 'Mu 01', model: '2020', licensePlate: 'XYZ-5678', type: 'Truck', maxCapacityKg: 180, currentOdometerKm: 120000, status: 'OnTrip', region: 'South', acquisitionCost: 450000 }
    });
    const v3 = await prisma.vehicle.create({
      data: { name: 'Mu 02', model: '2021', licensePlate: 'DEF-9012', type: 'Truck', maxCapacityKg: 150, currentOdometerKm: 65000, status: 'Available', region: 'North', acquisitionCost: 380000 }
    });
    const v4 = await prisma.vehicle.create({
      data: { name: 'Mu 03', model: '2018', licensePlate: 'GHI-3456', type: 'Van', maxCapacityKg: 50, currentOdometerKm: 150000, status: 'InShop', region: 'East', acquisitionCost: 200000 }
    });
    const v5 = await prisma.vehicle.create({
      data: { name: 'Mu 04', model: '2022', licensePlate: 'JKL-7890', type: 'Bike', maxCapacityKg: 25, currentOdometerKm: 25000, status: 'Available', region: 'West', acquisitionCost: 80000 }
    });
    
    // Create drivers
    const d1 = await prisma.driver.create({
      data: { name: 'John Smith', email: 'john@fleetflow.com', phone: '555-0101', licenseNumber: 'DL001', licenseCategory: 'CDL', licenseExpiryDate: new Date('2027-06-15'), status: 'OnDuty', safetyScore: 100 }
    });
    const d2 = await prisma.driver.create({
      data: { name: 'Sarah Johnson', email: 'sarah@fleetflow.com', phone: '555-0102', licenseNumber: 'DL002', licenseCategory: 'CDL', licenseExpiryDate: new Date('2026-03-20'), status: 'OnDuty', safetyScore: 95 }
    });
    const d3 = await prisma.driver.create({
      data: { name: 'Mike Davis', email: 'mike@fleetflow.com', phone: '555-0103', licenseNumber: 'DL003', licenseCategory: 'CDL', licenseExpiryDate: new Date('2026-02-10'), status: 'OffDuty', safetyScore: 88 }
    });
    const d4 = await prisma.driver.create({
      data: { name: 'Emily Brown', email: 'emily@fleetflow.com', phone: '555-0104', licenseNumber: 'DL004', licenseCategory: 'CDL', licenseExpiryDate: new Date('2025-12-01'), status: 'OnDuty', safetyScore: 72 }
    });
    
    // Create trips with realistic cargo weights and revenue
    const t1 = await prisma.trip.create({
      data: { vehicleId: v2.id, driverId: d1.id, origin: 'Warehouse A', destination: 'Store B', cargoWeightKg: 150, startOdometer: 120000, estimatedFuelCost: 1500, revenue: 8500, status: 'Dispatched', dispatchedAt: new Date() }
    });
    const t2 = await prisma.trip.create({
      data: { vehicleId: v1.id, driverId: d2.id, origin: 'Warehouse B', destination: 'Store C', cargoWeightKg: 45, startOdometer: 84000, endOdometer: 84200, estimatedFuelCost: 800, revenue: 4200, status: 'Completed', dispatchedAt: new Date(Date.now() - 86400000), completedAt: new Date(Date.now() - 43200000) }
    });
    const t3 = await prisma.trip.create({
      data: { vehicleId: v3.id, driverId: d1.id, origin: 'Warehouse A', destination: 'Store D', cargoWeightKg: 120, startOdometer: 65000, estimatedFuelCost: 1200, revenue: 6800, status: 'Draft' }
    });
    const t4 = await prisma.trip.create({
      data: { vehicleId: v5.id, driverId: d3.id, origin: 'Hub East', destination: 'Customer X', cargoWeightKg: 20, startOdometer: 25000, endOdometer: 25150, estimatedFuelCost: 200, revenue: 1200, status: 'Completed', dispatchedAt: new Date(Date.now() - 172800000), completedAt: new Date(Date.now() - 129600000) }
    });
    const t5 = await prisma.trip.create({
      data: { vehicleId: v2.id, driverId: d2.id, origin: 'Warehouse C', destination: 'Store E', cargoWeightKg: 160, startOdometer: 118000, estimatedFuelCost: 2000, revenue: 9200, status: 'Cancelled', dispatchedAt: new Date(Date.now() - 259200000) }
    });
    const t6 = await prisma.trip.create({
      data: { vehicleId: v1.id, driverId: d4.id, origin: 'Warehouse D', destination: 'Store F', cargoWeightKg: 40, startOdometer: 83800, estimatedFuelCost: 900, revenue: 5100, status: 'Draft' }
    });
    
    // Create fuel logs with realistic costs
    await prisma.fuelLog.create({
      data: { vehicleId: v2.id, tripId: t1.id, driverId: d1.id, liters: 120, costPerLiter: 102, totalCost: 12240, distanceKm: 400, hoursLogged: 6, maxRevenue: 8500, fuelDate: new Date(Date.now() - 3600000) }
    });
    await prisma.fuelLog.create({
      data: { vehicleId: v1.id, tripId: t2.id, driverId: d2.id, liters: 60, costPerLiter: 102, totalCost: 6120, distanceKm: 200, hoursLogged: 3, maxRevenue: 4200, fuelDate: new Date(Date.now() - 86400000) }
    });
    await prisma.fuelLog.create({
      data: { vehicleId: v3.id, liters: 80, costPerLiter: 102, totalCost: 8160, distanceKm: 300, hoursLogged: 5, maxRevenue: 6800, fuelDate: new Date(Date.now() - 172800000) }
    });
    await prisma.fuelLog.create({
      data: { vehicleId: v4.id, liters: 50, costPerLiter: 102, totalCost: 5100, distanceKm: 250, hoursLogged: 4, maxRevenue: 0, fuelDate: new Date(Date.now() - 259200000) }
    });
    await prisma.fuelLog.create({
      data: { vehicleId: v5.id, tripId: t4.id, driverId: d3.id, liters: 15, costPerLiter: 102, totalCost: 1530, distanceKm: 150, hoursLogged: 2, maxRevenue: 1200, fuelDate: new Date(Date.now() - 129600000) }
    });
    
    // Create maintenance logs with realistic costs
    await prisma.maintenanceLog.create({
      data: { vehicleId: v4.id, depotOrGarage: 'Central Garage', type: 'Oil Change', description: 'Regular oil change and filter replacement', cost: 3500, serviceDate: new Date(Date.now() - 604800000), status: 'Active' }
    });
    await prisma.maintenanceLog.create({
      data: { vehicleId: v2.id, depotOrGarage: 'North Depot', type: 'Tire Rotation', description: 'Full tire rotation and balance', cost: 2800, serviceDate: new Date(Date.now() - 1209600000), completedAt: new Date(Date.now() - 1123200000), status: 'Completed' }
    });
    await prisma.maintenanceLog.create({
      data: { vehicleId: v1.id, depotOrGarage: 'East Service Center', type: 'Brake Check', description: 'Annual brake inspection and pad replacement', cost: 4500, serviceDate: new Date(Date.now() - 2419200000), completedAt: new Date(Date.now() - 2332800000), status: 'Completed' }
    });
    
    res.json(success({ message: 'Database seeded successfully' }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Seed failed' });
  }
});

const PORT = 3001;

// Auto-seed function
async function seedIfNeeded() {
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log('Seeding database...');
      
      const hashedPassword = await bcrypt.hash('password123', 10);
      await prisma.user.create({
        data: { name: 'Manager User', email: 'manager@fleetflow.com', password: hashedPassword, role: 'Manager' }
      });
      await prisma.user.create({
        data: { name: 'Dispatcher User', email: 'dispatcher@fleetflow.com', password: hashedPassword, role: 'Dispatcher' }
      });
      await prisma.user.create({
        data: { name: 'Safety Officer', email: 'safety@fleetflow.com', password: hashedPassword, role: 'SafetyOfficer' }
      });
      await prisma.user.create({
        data: { name: 'Analyst User', email: 'analyst@fleetflow.com', password: hashedPassword, role: 'FinancialAnalyst' }
      });
      
      const v1 = await prisma.vehicle.create({
        data: { name: 'Mu 00', model: '2019', licensePlate: 'ABC-1234', type: 'Van', maxCapacityKg: 5000, currentOdometerKm: 84000, status: 'Available', region: 'North', acquisitionCost: 25000 }
      });
      const v2 = await prisma.vehicle.create({
        data: { name: 'Mu 01', model: '2020', licensePlate: 'XYZ-5678', type: 'Truck', maxCapacityKg: 15000, currentOdometerKm: 120000, status: 'OnTrip', region: 'South', acquisitionCost: 45000 }
      });
      const v3 = await prisma.vehicle.create({
        data: { name: 'Mu 02', model: '2021', licensePlate: 'DEF-9012', type: 'Truck', maxCapacityKg: 12000, currentOdometerKm: 65000, status: 'Available', region: 'North', acquisitionCost: 38000 }
      });
      const v4 = await prisma.vehicle.create({
        data: { name: 'Mu 03', model: '2018', licensePlate: 'GHI-3456', type: 'Van', maxCapacityKg: 3000, currentOdometerKm: 150000, status: 'InShop', region: 'East', acquisitionCost: 20000 }
      });
      const v5 = await prisma.vehicle.create({
        data: { name: 'Mu 04', model: '2022', licensePlate: 'JKL-7890', type: 'Bike', maxCapacityKg: 500, currentOdometerKm: 25000, status: 'Available', region: 'West', acquisitionCost: 8000 }
      });
      
      const d1 = await prisma.driver.create({
        data: { name: 'John Smith', email: 'john@fleetflow.com', phone: '555-0101', licenseNumber: 'DL001', licenseCategory: 'CDL', licenseExpiryDate: new Date('2027-06-15'), status: 'OnDuty', safetyScore: 100 }
      });
      const d2 = await prisma.driver.create({
        data: { name: 'Sarah Johnson', email: 'sarah@fleetflow.com', phone: '555-0102', licenseNumber: 'DL002', licenseCategory: 'CDL', licenseExpiryDate: new Date('2026-03-20'), status: 'OnDuty', safetyScore: 95 }
      });
      const d3 = await prisma.driver.create({
        data: { name: 'Mike Davis', email: 'mike@fleetflow.com', phone: '555-0103', licenseNumber: 'DL003', licenseCategory: 'CDL', licenseExpiryDate: new Date('2026-02-10'), status: 'OffDuty', safetyScore: 88 }
      });
      const d4 = await prisma.driver.create({
        data: { name: 'Emily Brown', email: 'emily@fleetflow.com', phone: '555-0104', licenseNumber: 'DL004', licenseCategory: 'CDL', licenseExpiryDate: new Date('2025-12-01'), status: 'OnDuty', safetyScore: 72 }
      });
      
      const t1 = await prisma.trip.create({
        data: { vehicleId: v2.id, driverId: d1.id, origin: 'Warehouse A', destination: 'Store B', cargoWeightKg: 8000, startOdometer: 120000, estimatedFuelCost: 150, revenue: 2500, status: 'Dispatched', dispatchedAt: new Date() }
      });
      const t2 = await prisma.trip.create({
        data: { vehicleId: v1.id, driverId: d2.id, origin: 'Warehouse B', destination: 'Store C', cargoWeightKg: 3000, startOdometer: 84000, endOdometer: 84200, estimatedFuelCost: 80, revenue: 1200, status: 'Completed', dispatchedAt: new Date(Date.now() - 86400000), completedAt: new Date(Date.now() - 43200000) }
      });
      const t3 = await prisma.trip.create({
        data: { vehicleId: v3.id, driverId: d1.id, origin: 'Warehouse A', destination: 'Store D', cargoWeightKg: 6000, startOdometer: 65000, estimatedFuelCost: 120, revenue: 1800, status: 'Draft' }
      });
      const t4 = await prisma.trip.create({
        data: { vehicleId: v5.id, driverId: d3.id, origin: 'Hub East', destination: 'Customer X', cargoWeightKg: 200, startOdometer: 25000, endOdometer: 25150, estimatedFuelCost: 20, revenue: 350, status: 'Completed', dispatchedAt: new Date(Date.now() - 172800000), completedAt: new Date(Date.now() - 129600000) }
      });
      const t5 = await prisma.trip.create({
        data: { vehicleId: v2.id, driverId: d2.id, origin: 'Warehouse C', destination: 'Store E', cargoWeightKg: 10000, startOdometer: 118000, estimatedFuelCost: 200, revenue: 3000, status: 'Cancelled', dispatchedAt: new Date(Date.now() - 259200000) }
      });
      const t6 = await prisma.trip.create({
        data: { vehicleId: v1.id, driverId: d4.id, origin: 'Warehouse D', destination: 'Store F', cargoWeightKg: 4000, startOdometer: 83800, estimatedFuelCost: 90, revenue: 1500, status: 'Draft' }
      });
      
      await prisma.fuelLog.create({
        data: { vehicleId: v2.id, tripId: t1.id, driverId: d1.id, liters: 80, costPerLiter: 1.5, totalCost: 120, distanceKm: 400, hoursLogged: 6, maxRevenue: 2500, fuelDate: new Date(Date.now() - 3600000) }
      });
      await prisma.fuelLog.create({
        data: { vehicleId: v1.id, tripId: t2.id, driverId: d2.id, liters: 40, costPerLiter: 1.5, totalCost: 60, distanceKm: 200, hoursLogged: 3, maxRevenue: 1200, fuelDate: new Date(Date.now() - 86400000) }
      });
      await prisma.fuelLog.create({
        data: { vehicleId: v3.id, liters: 60, costPerLiter: 1.5, totalCost: 90, distanceKm: 300, hoursLogged: 5, maxRevenue: 1800, fuelDate: new Date(Date.now() - 172800000) }
      });
      await prisma.fuelLog.create({
        data: { vehicleId: v4.id, liters: 50, costPerLiter: 1.5, totalCost: 75, distanceKm: 250, hoursLogged: 4, maxRevenue: 0, fuelDate: new Date(Date.now() - 259200000) }
      });
      await prisma.fuelLog.create({
        data: { vehicleId: v5.id, tripId: t4.id, driverId: d3.id, liters: 10, costPerLiter: 1.5, totalCost: 15, distanceKm: 150, hoursLogged: 2, maxRevenue: 350, fuelDate: new Date(Date.now() - 129600000) }
      });
      
      await prisma.maintenanceLog.create({
        data: { vehicleId: v4.id, depotOrGarage: 'Central Garage', type: 'Oil Change', description: 'Regular oil change and filter replacement', cost: 150, serviceDate: new Date(Date.now() - 604800000), status: 'Active' }
      });
      await prisma.maintenanceLog.create({
        data: { vehicleId: v2.id, depotOrGarage: 'North Depot', type: 'Tire Rotation', description: 'Full tire rotation and balance', cost: 80, serviceDate: new Date(Date.now() - 1209600000), completedAt: new Date(Date.now() - 1123200000), status: 'Completed' }
      });
      await prisma.maintenanceLog.create({
        data: { vehicleId: v1.id, depotOrGarage: 'East Service Center', type: 'Brake Check', description: 'Annual brake inspection and pad replacement', cost: 200, serviceDate: new Date(Date.now() - 2419200000), completedAt: new Date(Date.now() - 2332800000), status: 'Completed' }
      });
      
      console.log('Database seeded successfully!');
    } else {
      console.log('Database already has data, skipping seed.');
    }
  } catch (err) {
    console.error('Error seeding database:', err);
  }
}

app.listen(PORT, async () => {
  console.log(`FleetFlow API running on port ${PORT}`);
  await seedIfNeeded();
});
