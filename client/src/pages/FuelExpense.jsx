import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../App';

function FuelExpense() {
  const [fuelLogs, setFuelLogs] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPanel, setShowPanel] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [totalCost, setTotalCost] = useState(0);
  const [formData, setFormData] = useState({
    vehicleId: '',
    tripId: '',
    driverId: '',
    liters: '',
    costPerLiter: '',
    distanceKm: '',
    hoursLogged: '',
    maxRevenue: '',
    fuelDate: ''
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  
  const canAddExpense = user?.role === 'Manager' || user?.role === 'Dispatcher' || user?.role === 'FinancialAnalyst';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [fuelRes, vehiclesRes, driversRes] = await Promise.all([
        api.get('/fuel'),
        api.get('/vehicles'),
        api.get('/drivers')
      ]);
      if (fuelRes.data.success) setFuelLogs(fuelRes.data.data);
      if (vehiclesRes.data.success) setVehicles(vehiclesRes.data.data);
      if (driversRes.data.success) setDrivers(driversRes.data.data);
    } catch (err) {
      console.error('Failed to fetch data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedVehicle) {
      calculateTotalCost(selectedVehicle);
    }
  }, [selectedVehicle, fuelLogs]);

  const calculateTotalCost = async (vehicleId) => {
    try {
      const res = await api.get(`/analytics/vehicle/${vehicleId}`);
      if (res.data.success) {
        const data = res.data.data;
        setTotalCost(data.totalFuelCost + data.totalMaintenanceCost);
      }
    } catch (err) {
      console.error('Failed to calculate cost:', err);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Vehicle validation
    if (!formData.vehicleId) {
      newErrors.vehicleId = 'Please select a vehicle';
    }
    
    // Liters validation
    if (!formData.liters) {
      newErrors.liters = 'Liters is required';
    } else {
      const liters = parseFloat(formData.liters);
      if (isNaN(liters) || liters <= 0) {
        newErrors.liters = 'Liters must be a positive number';
      } else if (liters > 10000) {
        newErrors.liters = 'Liters cannot exceed 10,000';
      }
    }
    
    // Cost Per Liter validation
    if (!formData.costPerLiter) {
      newErrors.costPerLiter = 'Cost per liter is required';
    } else {
      const cost = parseFloat(formData.costPerLiter);
      if (isNaN(cost) || cost <= 0) {
        newErrors.costPerLiter = 'Cost must be a positive number';
      } else if (cost > 100) {
        newErrors.costPerLiter = 'Cost per liter is too high';
      }
    }
    
    // Distance validation (optional)
    if (formData.distanceKm) {
      const distance = parseFloat(formData.distanceKm);
      if (isNaN(distance) || distance <= 0) {
        newErrors.distanceKm = 'Distance must be a positive number';
      } else if (distance > 50000) {
        newErrors.distanceKm = 'Distance cannot exceed 50,000 km';
      }
    }
    
    // Hours validation (optional)
    if (formData.hoursLogged) {
      const hours = parseFloat(formData.hoursLogged);
      if (isNaN(hours) || hours <= 0) {
        newErrors.hoursLogged = 'Hours must be a positive number';
      } else if (hours > 1000) {
        newErrors.hoursLogged = 'Hours cannot exceed 1,000';
      }
    }
    
    // Max Revenue validation (optional)
    if (formData.maxRevenue) {
      const revenue = parseFloat(formData.maxRevenue);
      if (isNaN(revenue) || revenue < 0) {
        newErrors.maxRevenue = 'Revenue must be a positive number';
      } else if (revenue > 10000000) {
        newErrors.maxRevenue = 'Revenue is too high';
      }
    }
    
    // Fuel Date validation (optional)
    if (formData.fuelDate) {
      const fuelDate = new Date(formData.fuelDate);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      
      if (fuelDate > today) {
        newErrors.fuelDate = 'Fuel date cannot be in the future';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    setSaving(true);
    
    const data = {
      vehicleId: formData.vehicleId,
      tripId: formData.tripId || undefined,
      driverId: formData.driverId || undefined,
      liters: parseFloat(formData.liters),
      costPerLiter: parseFloat(formData.costPerLiter),
      distanceKm: formData.distanceKm ? parseFloat(formData.distanceKm) : undefined,
      hoursLogged: formData.hoursLogged ? parseFloat(formData.hoursLogged) : undefined,
      maxRevenue: parseFloat(formData.maxRevenue) || 0,
      fuelDate: formData.fuelDate || undefined
    };

    try {
      const res = await api.post('/fuel', data);
      if (res.data.success) {
        fetchData();
        closePanel();
        if (formData.vehicleId === selectedVehicle) {
          calculateTotalCost(selectedVehicle);
        }
      }
    } catch (err) {
      setErrors({ submit: err.response?.data?.message || 'Failed to create fuel log' });
    } finally {
      setSaving(false);
    }
  };

  const closePanel = () => {
    setShowPanel(false);
    setFormData({
      vehicleId: '',
      tripId: '',
      driverId: '',
      liters: '',
      costPerLiter: '',
      distanceKm: '',
      hoursLogged: '',
      maxRevenue: '',
      fuelDate: ''
    });
    setErrors({});
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  const filteredLogs = selectedVehicle 
    ? fuelLogs.filter(log => log.vehicleId === selectedVehicle)
    : fuelLogs;

  return (
    <div>
      <div className="table-container">
        <div className="table-header">
          <h3 className="table-title">Fuel & Expense Logs</h3>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <select 
              className="form-select" 
              style={{ width: '200px' }}
              value={selectedVehicle}
              onChange={(e) => setSelectedVehicle(e.target.value)}
            >
              <option value="">All Vehicles</option>
              {vehicles.map(v => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
            {canAddExpense && (
              <button className="btn btn-primary" onClick={() => { setErrors({}); setShowPanel(true); }}>
                Add an Expense
              </button>
            )}
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Trip ID</th>
              <th>Vehicle</th>
              <th>Driver</th>
              <th>Distance (km)</th>
              <th>Fuel Expense</th>
              <th>Hrs</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.map((log) => (
              <tr key={log.id}>
                <td>{log.tripId ? `TRP-${log.tripId.slice(0, 4)}` : '-'}</td>
                <td>{log.vehicle?.name || 'N/A'}</td>
                <td>{log.driver?.name || '-'}</td>
                <td>{log.distanceKm || '-'}</td>
                <td>Rs. {log.totalCost.toFixed(2)}</td>
                <td>{log.hoursLogged || '-'}</td>
                <td>{new Date(log.fuelDate).toLocaleDateString()}</td>
              </tr>
            ))}
            {filteredLogs.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center">No fuel logs found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Summary Card */}
      {selectedVehicle && (
        <div className="summary-card">
          <div className="summary-label">
            Total Operational Cost for {vehicles.find(v => v.id === selectedVehicle)?.name}
          </div>
          <div className="summary-value">
            Rs. {totalCost.toFixed(2)}
          </div>
          <div style={{ fontSize: '12px', opacity: 0.8, marginTop: '5px' }}>
            (Fuel + Maintenance)
          </div>
        </div>
      )}

      {/* Slide Panel with Validation */}
      <div className={`slide-panel ${showPanel ? 'open' : ''}`}>
        <div className="slide-panel-header">
          <h3 className="slide-panel-title">New Expense</h3>
          <button className="slide-panel-close" onClick={closePanel}>&times;</button>
        </div>
        <div className="slide-panel-content">
          {errors.submit && (
            <div style={{ 
              padding: '10px', 
              background: '#fee2e2', 
              color: '#991b1b', 
              borderRadius: '6px',
              marginBottom: '15px',
              fontSize: '13px'
            }}>
              {errors.submit}
            </div>
          )}
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Vehicle *</label>
              <select
                name="vehicleId"
                className={`form-select ${errors.vehicleId ? 'error' : ''}`}
                value={formData.vehicleId}
                onChange={handleChange}
                required
              >
                <option value="">Select a vehicle</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.type})
                  </option>
                ))}
              </select>
              {errors.vehicleId && <div className="form-error">{errors.vehicleId}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Trip (optional)</label>
              <select
                name="tripId"
                className="form-select"
                value={formData.tripId}
                onChange={handleChange}
              >
                <option value="">Select a trip</option>
                {fuelLogs.filter(l => l.tripId).map(l => (
                  <option key={l.tripId} value={l.tripId}>Trip {l.tripId.slice(0, 8)}</option>
                ))}
              </select>
            </div>
            
            <div className="form-group">
              <label className="form-label">Driver (optional)</label>
              <select
                name="driverId"
                className="form-select"
                value={formData.driverId}
                onChange={handleChange}
              >
                <option value="">Select a driver</option>
                {drivers.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            
            <div className="form-group">
              <label className="form-label">Date</label>
              <input
                type="date"
                name="fuelDate"
                className={`form-input ${errors.fuelDate ? 'error' : ''}`}
                value={formData.fuelDate}
                onChange={handleChange}
              />
              {errors.fuelDate && <div className="form-error">{errors.fuelDate}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Liters *</label>
              <input
                type="number"
                name="liters"
                className={`form-input ${errors.liters ? 'error' : ''}`}
                value={formData.liters}
                onChange={handleChange}
                placeholder="e.g., 40"
                min="0.01"
                step="0.01"
                required
              />
              {errors.liters && <div className="form-error">{errors.liters}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Cost Per Liter (Rs) *</label>
              <input
                type="number"
                name="costPerLiter"
                className={`form-input ${errors.costPerLiter ? 'error' : ''}`}
                value={formData.costPerLiter}
                onChange={handleChange}
                placeholder="e.g., 1.5"
                min="0.01"
                step="0.01"
                required
              />
              {errors.costPerLiter && <div className="form-error">{errors.costPerLiter}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Distance (km)</label>
              <input
                type="number"
                name="distanceKm"
                className={`form-input ${errors.distanceKm ? 'error' : ''}`}
                value={formData.distanceKm}
                onChange={handleChange}
                placeholder="e.g., 200"
                min="0"
                step="0.1"
              />
              {errors.distanceKm && <div className="form-error">{errors.distanceKm}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Hours Logged</label>
              <input
                type="number"
                name="hoursLogged"
                className={`form-input ${errors.hoursLogged ? 'error' : ''}`}
                value={formData.hoursLogged}
                onChange={handleChange}
                placeholder="e.g., 3"
                min="0"
                step="0.5"
              />
              {errors.hoursLogged && <div className="form-error">{errors.hoursLogged}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Max Revenue (Rs)</label>
              <input
                type="number"
                name="maxRevenue"
                className={`form-input ${errors.maxRevenue ? 'error' : ''}`}
                value={formData.maxRevenue}
                onChange={handleChange}
                placeholder="e.g., 1200"
                min="0"
                step="0.01"
              />
              {errors.maxRevenue && <div className="form-error">{errors.maxRevenue}</div>}
            </div>
            
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Creating...' : 'Create'}
              </button>
              <button type="button" className="btn btn-outline" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default FuelExpense;
