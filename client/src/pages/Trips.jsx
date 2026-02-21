import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../App';

function Trips() {
  const [trips, setTrips] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPanel, setShowPanel] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [formData, setFormData] = useState({
    vehicleId: '',
    driverId: '',
    origin: '',
    destination: '',
    cargoWeightKg: '',
    distanceKm: '',
    estimatedFuelCost: '',
    revenue: ''
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(null);
  const [endOdometer, setEndOdometer] = useState('');
  const [completeErrors, setCompleteErrors] = useState('');
  const { user } = useAuth();
  
  // Fleet Manager: Oversee vehicle health, asset lifecycle, and scheduling
  // Dispatcher: Create trips, assign drivers, and validate cargo loads
  const canDispatchTrip = user?.role === 'Dispatcher' || user?.role === 'Manager';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [tripsRes, vehiclesRes, driversRes] = await Promise.all([
        api.get('/trips'),
        api.get('/vehicles?status=Available'),
        api.get('/drivers/available')
      ]);
      if (tripsRes.data.success) setTrips(tripsRes.data.data);
      if (vehiclesRes.data.success) setVehicles(vehiclesRes.data.data);
      if (driversRes.data.success) setDrivers(driversRes.data.data);
    } catch (err) {
      console.error('Failed to fetch data:', err);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Vehicle validation
    if (!formData.vehicleId) {
      newErrors.vehicleId = 'Please select a vehicle';
    }
    
    // Driver validation
    if (!formData.driverId) {
      newErrors.driverId = 'Please select a driver';
    }
    
    // Origin validation
    if (!formData.origin.trim()) {
      newErrors.origin = 'Origin address is required';
    } else if (formData.origin.length < 3) {
      newErrors.origin = 'Origin must be at least 3 characters';
    } else if (formData.origin.length > 100) {
      newErrors.origin = 'Origin must be less than 100 characters';
    }
    
    // Destination validation
    if (!formData.destination.trim()) {
      newErrors.destination = 'Destination address is required';
    } else if (formData.destination.length < 3) {
      newErrors.destination = 'Destination must be at least 3 characters';
    } else if (formData.destination.length > 100) {
      newErrors.destination = 'Destination must be less than 100 characters';
    }
    
    // Cargo weight validation - Indian delivery standards
    if (!formData.cargoWeightKg) {
      newErrors.cargoWeightKg = 'Cargo weight is required';
    } else {
      const weight = parseInt(formData.cargoWeightKg);
      if (isNaN(weight) || weight <= 0) {
        newErrors.cargoWeightKg = 'Cargo weight must be a positive number';
      } else if (weight > 200) {
        newErrors.cargoWeightKg = 'Cargo weight cannot exceed 200 kg';
      } else if (selectedVehicle) {
        // Validate against vehicle capacity (this is checked server-side too)
        if (weight > selectedVehicle.maxCapacityKg) {
          newErrors.cargoWeightKg = `Cargo weight exceeds vehicle capacity of ${selectedVehicle.maxCapacityKg}kg`;
        }
      }
    }
    
    // Distance validation (optional but if provided must be valid)
    if (formData.distanceKm) {
      const distance = parseFloat(formData.distanceKm);
      if (isNaN(distance) || distance <= 0) {
        newErrors.distanceKm = 'Distance must be a positive number';
      } else if (distance > 500) {
        newErrors.distanceKm = 'Distance cannot exceed 500 km per trip';
      }
    }
    
    // Estimated fuel cost validation (optional)
    if (formData.estimatedFuelCost) {
      const cost = parseFloat(formData.estimatedFuelCost);
      if (isNaN(cost) || cost < 0) {
        newErrors.estimatedFuelCost = 'Fuel cost must be a positive number';
      } else if (cost > 100000) {
        newErrors.estimatedFuelCost = 'Fuel cost is too high';
      }
    }
    
    // Revenue validation (optional)
    if (formData.revenue) {
      const rev = parseFloat(formData.revenue);
      if (isNaN(rev) || rev < 0) {
        newErrors.revenue = 'Revenue must be a positive number';
      } else if (rev > 10000000) {
        newErrors.revenue = 'Revenue is too high';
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
    
    if (name === 'vehicleId') {
      const vehicle = vehicles.find(v => v.id === value);
      setSelectedVehicle(vehicle);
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
      driverId: formData.driverId,
      origin: formData.origin.trim(),
      destination: formData.destination.trim(),
      cargoWeightKg: parseInt(formData.cargoWeightKg),
      distanceKm: formData.distanceKm ? parseFloat(formData.distanceKm) : undefined,
      estimatedFuelCost: parseFloat(formData.estimatedFuelCost) || 0,
      revenue: parseFloat(formData.revenue) || 0
    };

    try {
      const res = await api.post('/trips', data);
      if (res.data.success) {
        fetchData();
        closePanel();
      }
    } catch (err) {
      setErrors({ submit: err.response?.data?.message || 'Failed to create trip' });
    } finally {
      setSaving(false);
    }
  };

  const handleDispatch = async (tripId) => {
    try {
      const res = await api.put(`/trips/${tripId}/dispatch`);
      if (res.data.success) {
        fetchData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to dispatch trip');
    }
  };

  const handleComplete = async () => {
    setCompleteErrors('');
    
    if (!showCompleteModal) return;
    
    // Validate odometer
    if (!endOdometer) {
      setCompleteErrors('Please enter the final odometer reading');
      return;
    }
    
    const odometer = parseInt(endOdometer);
    if (isNaN(odometer) || odometer <= 0) {
      setCompleteErrors('Odometer must be a positive number');
      return;
    }
    
    try {
      const res = await api.put(`/trips/${showCompleteModal}/complete`, { endOdometer: odometer });
      if (res.data.success) {
        fetchData();
        setShowCompleteModal(null);
        setEndOdometer('');
      }
    } catch (err) {
      setCompleteErrors(err.response?.data?.message || 'Failed to complete trip');
    }
  };

  const handleCancel = async (tripId) => {
    if (!confirm('Are you sure you want to cancel this trip?')) return;
    
    try {
      const res = await api.put(`/trips/${tripId}/cancel`);
      if (res.data.success) {
        fetchData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel trip');
    }
  };

  const closePanel = () => {
    setShowPanel(false);
    setFormData({
      vehicleId: '',
      driverId: '',
      origin: '',
      destination: '',
      cargoWeightKg: '',
      distanceKm: '',
      estimatedFuelCost: '',
      revenue: ''
    });
    setSelectedVehicle(null);
    setErrors({});
  };

  const getStatusClass = (status) => {
    const statusMap = {
      'Draft': 'status-draft',
      'Dispatched': 'status-dispatched',
      'Completed': 'status-completed',
      'Cancelled': 'status-cancelled'
    };
    return statusMap[status] || '';
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <div className="table-container">
        <div className="table-header">
          <h3 className="table-title">Trips</h3>
          {canDispatchTrip && (
            <button className="btn btn-primary" onClick={() => { setErrors({}); setShowPanel(true); }}>
              New Trip
            </button>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>Trip #</th>
              <th>Fleet Type</th>
              <th>Origin</th>
              <th>Destination</th>
              <th>Cargo (kg)</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {trips.map((trip, index) => (
              <tr key={trip.id}>
                <td>TRP-{String(index + 1).padStart(4, '0')}</td>
                <td>{trip.vehicle?.type}</td>
                <td>{trip.origin}</td>
                <td>{trip.destination}</td>
                <td>{trip.cargoWeightKg.toLocaleString()}</td>
                <td>
                  <span className={`status-pill ${getStatusClass(trip.status)}`}>
                    {trip.status}
                  </span>
                </td>
                <td>
                  <div className="action-btns">
                    {trip.status === 'Draft' && canDispatchTrip && (
                      <>
                        <button 
                          className="action-btn view"
                          onClick={() => handleDispatch(trip.id)}
                        >
                          Dispatch
                        </button>
                        <button 
                          className="action-btn delete"
                          onClick={() => handleCancel(trip.id)}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {trip.status === 'Dispatched' && canDispatchTrip && (
                      <>
                        <button 
                          className="action-btn edit"
                          onClick={() => setShowCompleteModal(trip.id)}
                        >
                          Complete
                        </button>
                        <button 
                          className="action-btn delete"
                          onClick={() => handleCancel(trip.id)}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {trip.status === 'Completed' && (
                      <span style={{ color: '#6b7280', fontSize: '12px' }}>Completed</span>
                    )}
                    {trip.status === 'Cancelled' && (
                      <span style={{ color: '#6b7280', fontSize: '12px' }}>Cancelled</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {trips.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center">No trips found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Slide Panel - New Trip Form with Validation */}
      <div className={`slide-panel ${showPanel ? 'open' : ''}`}>
        <div className="slide-panel-header">
          <h3 className="slide-panel-title">New Trip</h3>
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
              <label className="form-label">Select Vehicle *</label>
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
                    {v.name} ({v.type}) - {v.maxCapacityKg}kg capacity
                  </option>
                ))}
              </select>
              {errors.vehicleId && <div className="form-error">{errors.vehicleId}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Cargo Weight (kg) *</label>
              <input
                type="number"
                name="cargoWeightKg"
                className={`form-input ${errors.cargoWeightKg ? 'error' : ''}`}
                value={formData.cargoWeightKg}
                onChange={handleChange}
                placeholder="Enter cargo weight"
                min="1"
                max="200"
                required
              />
              {errors.cargoWeightKg ? (
                <div className="form-error">{errors.cargoWeightKg}</div>
              ) : selectedVehicle ? (
                <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                  Max capacity: {selectedVehicle.maxCapacityKg}kg
                  {selectedVehicle.type === 'Bike' && ' (Bike max: 30kg)'}
                  {selectedVehicle.type === 'Truck' && ' (Truck max: 200kg)'}
                  {selectedVehicle.type === 'Van' && ' (Van max: 70kg)'}
                </div>
              ) : null}
            </div>
            
            <div className="form-group">
              <label className="form-label">Select Driver *</label>
              <select
                name="driverId"
                className={`form-select ${errors.driverId ? 'error' : ''}`}
                value={formData.driverId}
                onChange={handleChange}
                required
              >
                <option value="">Select a driver</option>
                {drivers.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name} (License: {d.licenseNumber})
                  </option>
                ))}
              </select>
              {errors.driverId && <div className="form-error">{errors.driverId}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Origin Address *</label>
              <input
                type="text"
                name="origin"
                className={`form-input ${errors.origin ? 'error' : ''}`}
                value={formData.origin}
                onChange={handleChange}
                placeholder="e.g., Warehouse A"
                required
              />
              {errors.origin && <div className="form-error">{errors.origin}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Destination *</label>
              <input
                type="text"
                name="destination"
                className={`form-input ${errors.destination ? 'error' : ''}`}
                value={formData.destination}
                onChange={handleChange}
                placeholder="e.g., Store B"
                required
              />
              {errors.destination && <div className="form-error">{errors.destination}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Distance (km)</label>
              <input
                type="number"
                name="distanceKm"
                className={`form-input ${errors.distanceKm ? 'error' : ''}`}
                value={formData.distanceKm}
                onChange={handleChange}
                placeholder="e.g., 50"
                min="0"
                max="10000"
              />
              {errors.distanceKm ? (
                <div className="form-error">{errors.distanceKm}</div>
              ) : selectedVehicle?.type === 'Bike' ? (
                <small style={{ color: '#6b7280', fontSize: '12px' }}>Bike max: 50km</small>
              ) : null}
            </div>
            
            <div className="form-group">
              <label className="form-label">Estimated Fuel Cost (Rs)</label>
              <input
                type="number"
                name="estimatedFuelCost"
                className={`form-input ${errors.estimatedFuelCost ? 'error' : ''}`}
                value={formData.estimatedFuelCost}
                onChange={handleChange}
                placeholder="e.g., 150"
                min="0"
                step="0.01"
              />
              {errors.estimatedFuelCost && <div className="form-error">{errors.estimatedFuelCost}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Revenue (Rs)</label>
              <input
                type="number"
                name="revenue"
                className={`form-input ${errors.revenue ? 'error' : ''}`}
                value={formData.revenue}
                onChange={handleChange}
                placeholder="e.g., 2500"
                min="0"
                step="0.01"
              />
              {errors.revenue && <div className="form-error">{errors.revenue}</div>}
            </div>
            
            <div className="form-actions">
              <button 
                type="submit" 
                className="btn btn-accent"
                disabled={saving}
              >
                {saving ? 'Creating...' : 'Confirm & Dispatch Trip'}
              </button>
              <button type="button" className="btn btn-outline" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Complete Trip Modal with Validation */}
      {showCompleteModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Complete Trip</h3>
              <button className="modal-close" onClick={() => { setShowCompleteModal(null); setEndOdometer(''); setCompleteErrors(''); }}>&times;</button>
            </div>
            {completeErrors && (
              <div style={{ 
                padding: '10px', 
                background: '#fee2e2', 
                color: '#991b1b', 
                borderRadius: '6px',
                marginBottom: '15px',
                fontSize: '13px'
              }}>
                {completeErrors}
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Final Odometer Reading (km) *</label>
              <input
                type="number"
                className={`form-input ${completeErrors ? 'error' : ''}`}
                value={endOdometer}
                onChange={(e) => { setEndOdometer(e.target.value); setCompleteErrors(''); }}
                placeholder="Enter final odometer reading"
                min="1"
              />
            </div>
            <div className="form-actions">
              <button className="btn btn-success" onClick={handleComplete}>
                Complete Trip
              </button>
              <button className="btn btn-outline" onClick={() => { setShowCompleteModal(null); setEndOdometer(''); setCompleteErrors(''); }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Trips;
