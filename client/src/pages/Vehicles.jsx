import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../App';

function Vehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPanel, setShowPanel] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    model: '',
    licensePlate: '',
    type: 'Van',
    maxCapacityKg: '',
    currentOdometerKm: '',
    acquisitionCost: '',
    region: ''
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  
  // Manager: Oversee vehicle health, asset lifecycle, and scheduling
  // Dispatcher: Can view vehicles but not edit
  const canAddVehicle = user?.role === 'Manager';
  const canEditVehicle = user?.role === 'Manager';

  useEffect(() => {
    fetchVehicles();
  }, []);

  const fetchVehicles = async () => {
    try {
      const res = await api.get('/vehicles');
      if (res.data.success) {
        setVehicles(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch vehicles:', err);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = 'Vehicle name is required';
    } else if (formData.name.length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    } else if (formData.name.length > 50) {
      newErrors.name = 'Name must be less than 50 characters';
    }
    
    // License Plate validation
    if (!formData.licensePlate.trim()) {
      newErrors.licensePlate = 'License plate is required';
    } else if (!/^[A-Za-z0-9\-]{3,15}$/.test(formData.licensePlate)) {
      newErrors.licensePlate = 'Invalid license plate format (e.g., ABC-1234)';
    }
    
    // Model validation
    if (!formData.model.trim()) {
      newErrors.model = 'Model is required';
    } else if (!/^\d{4}$/.test(formData.model) && !/^[A-Za-z0-9\s\-]+$/.test(formData.model)) {
      newErrors.model = 'Enter a valid model (e.g., 2019 or X-500)';
    }
    
    // Max Capacity validation
    if (!formData.maxCapacityKg) {
      newErrors.maxCapacityKg = 'Max capacity is required';
    } else {
      const capacity = parseInt(formData.maxCapacityKg);
      if (isNaN(capacity) || capacity <= 0) {
        newErrors.maxCapacityKg = 'Capacity must be a positive number';
      } else if (capacity > 50000) {
        newErrors.maxCapacityKg = 'Capacity cannot exceed 50,000 kg';
      }
      
      // Vehicle type specific validation - Indian delivery standards
      if (formData.type === 'Bike' && capacity > 30) {
        newErrors.maxCapacityKg = 'Bike max capacity cannot exceed 30 kg';
      } else if (formData.type === 'Truck' && capacity > 200) {
        newErrors.maxCapacityKg = 'Truck max capacity cannot exceed 200 kg';
      } else if (formData.type === 'Van' && capacity > 70) {
        newErrors.maxCapacityKg = 'Van max capacity cannot exceed 70 kg';
      }
    }
    
    // Odometer validation
    if (formData.currentOdometerKm) {
      const odometer = parseInt(formData.currentOdometerKm);
      if (isNaN(odometer) || odometer < 0) {
        newErrors.currentOdometerKm = 'Odometer must be a positive number';
      } else if (odometer > 9999999) {
        newErrors.currentOdometerKm = 'Odometer value too high';
      }
    }
    
    // Acquisition Cost validation
    if (formData.acquisitionCost) {
      const cost = parseFloat(formData.acquisitionCost);
      if (isNaN(cost) || cost < 0) {
        newErrors.acquisitionCost = 'Cost must be a positive number';
      } else if (cost > 10000000) {
        newErrors.acquisitionCost = 'Cost value too high';
      }
    }
    
    // Region validation
    if (!formData.region.trim()) {
      newErrors.region = 'Region is required';
    } else if (formData.region.length < 2) {
      newErrors.region = 'Region must be at least 2 characters';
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
      name: formData.name.trim(),
      model: formData.model.trim(),
      licensePlate: formData.licensePlate.trim().toUpperCase(),
      type: formData.type,
      maxCapacityKg: parseInt(formData.maxCapacityKg),
      currentOdometerKm: parseInt(formData.currentOdometerKm) || 0,
      acquisitionCost: parseFloat(formData.acquisitionCost) || 0,
      region: formData.region.trim()
    };

    try {
      if (editingVehicle) {
        const res = await api.put(`/vehicles/${editingVehicle.id}`, data);
        if (res.data.success) {
          fetchVehicles();
          closePanel();
        }
      } else {
        const res = await api.post('/vehicles', data);
        if (res.data.success) {
          fetchVehicles();
          closePanel();
        }
      }
    } catch (err) {
      setErrors({ submit: err.response?.data?.message || 'Failed to save vehicle' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (vehicle) => {
    if (!canEditVehicle) return;
    setEditingVehicle(vehicle);
    setFormData({
      name: vehicle.name,
      model: vehicle.model,
      licensePlate: vehicle.licensePlate,
      type: vehicle.type,
      maxCapacityKg: vehicle.maxCapacityKg,
      currentOdometerKm: vehicle.currentOdometerKm,
      acquisitionCost: vehicle.acquisitionCost,
      region: vehicle.region
    });
    setErrors({});
    setShowPanel(true);
  };

  const handleDelete = async (id) => {
    if (!canEditVehicle) return;
    if (!confirm('Are you sure you want to retire this vehicle?')) return;
    
    try {
      const res = await api.delete(`/vehicles/${id}`);
      if (res.data.success) {
        fetchVehicles();
      }
    } catch (err) {
      alert('Failed to retire vehicle');
    }
  };

  const closePanel = () => {
    setShowPanel(false);
    setEditingVehicle(null);
    setFormData({
      name: '',
      model: '',
      licensePlate: '',
      type: 'Van',
      maxCapacityKg: '',
      currentOdometerKm: '',
      acquisitionCost: '',
      region: ''
    });
    setErrors({});
  };

  const getStatusClass = (status) => {
    const statusMap = {
      'Available': 'status-available',
      'OnTrip': 'status-ontrip',
      'InShop': 'status-inshop',
      'Retired': 'status-retired'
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
          <h3 className="table-title">Vehicles</h3>
          {canEditVehicle && (
            <button className="btn btn-primary" onClick={() => { setErrors({}); setShowPanel(true); }}>
              New Vehicle
            </button>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Plate</th>
              <th>Model</th>
              <th>Type</th>
              <th>Capacity (kg)</th>
              <th>Odometer (km)</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((vehicle) => (
              <tr key={vehicle.id}>
                <td>{vehicle.name}</td>
                <td>{vehicle.licensePlate}</td>
                <td>{vehicle.model}</td>
                <td>{vehicle.type}</td>
                <td>{vehicle.maxCapacityKg.toLocaleString()}</td>
                <td>{vehicle.currentOdometerKm.toLocaleString()}</td>
                <td>
                  <span className={`status-pill ${getStatusClass(vehicle.status)}`}>
                    {vehicle.status}
                  </span>
                </td>
                <td>
                  {canEditVehicle ? (
                    <div className="action-btns">
                      <button 
                        className="action-btn edit"
                        onClick={() => handleEdit(vehicle)}
                        disabled={vehicle.status === 'Retired'}
                      >
                        Edit
                      </button>
                      <button 
                        className="action-btn delete"
                        onClick={() => handleDelete(vehicle.id)}
                        disabled={vehicle.status === 'Retired'}
                      >
                        Retire
                      </button>
                    </div>
                  ) : (
                    <span style={{ color: '#6b7280', fontSize: '12px' }}>View Only</span>
                  )}
                </td>
              </tr>
            ))}
            {vehicles.length === 0 && (
              <tr>
                <td colSpan="8" className="text-center">No vehicles found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Slide Panel with Validation */}
      <div className={`slide-panel ${showPanel ? 'open' : ''}`}>
        <div className="slide-panel-header">
          <h3 className="slide-panel-title">
            {editingVehicle ? 'Edit Vehicle' : 'New Vehicle'}
          </h3>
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
              <label className="form-label">Vehicle Name *</label>
              <input
                type="text"
                name="name"
                className={`form-input ${errors.name ? 'error' : ''}`}
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g., Mu 00"
                required
              />
              {errors.name && <div className="form-error">{errors.name}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">License Plate *</label>
              <input
                type="text"
                name="licensePlate"
                className={`form-input ${errors.licensePlate ? 'error' : ''}`}
                value={formData.licensePlate}
                onChange={handleChange}
                placeholder="e.g., ABC-1234"
                required
              />
              {errors.licensePlate && <div className="form-error">{errors.licensePlate}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Model *</label>
              <input
                type="text"
                name="model"
                className={`form-input ${errors.model ? 'error' : ''}`}
                value={formData.model}
                onChange={handleChange}
                placeholder="e.g., 2019"
                required
              />
              {errors.model && <div className="form-error">{errors.model}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Vehicle Type *</label>
              <select
                name="type"
                className="form-select"
                value={formData.type}
                onChange={handleChange}
              >
                <option value="Truck">Truck (Max 200kg)</option>
                <option value="Van">Van (Max 70kg)</option>
                <option value="Bike">Bike (Max 30kg)</option>
              </select>
            </div>
            
            <div className="form-group">
              <label className="form-label">Max Capacity (kg) *</label>
              <input
                type="number"
                name="maxCapacityKg"
                className={`form-input ${errors.maxCapacityKg ? 'error' : ''}`}
                value={formData.maxCapacityKg}
                onChange={handleChange}
                placeholder="e.g., 50"
                min="1"
                max="200"
                required
              />
              {errors.maxCapacityKg && <div className="form-error">{errors.maxCapacityKg}</div>}
              <small style={{ color: '#6b7280', fontSize: '12px' }}>
                {formData.type === 'Bike' && 'Bike max: 30 kg'}
                {formData.type === 'Truck' && 'Truck max: 200 kg'}
                {formData.type === 'Van' && 'Van max: 70 kg'}
              </small>
            </div>
            
            <div className="form-group">
              <label className="form-label">Current Odometer (km)</label>
              <input
                type="number"
                name="currentOdometerKm"
                className={`form-input ${errors.currentOdometerKm ? 'error' : ''}`}
                value={formData.currentOdometerKm}
                onChange={handleChange}
                placeholder="e.g., 84000"
                min="0"
                max="9999999"
              />
              {errors.currentOdometerKm && <div className="form-error">{errors.currentOdometerKm}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Acquisition Cost (Rs)</label>
              <input
                type="number"
                name="acquisitionCost"
                className={`form-input ${errors.acquisitionCost ? 'error' : ''}`}
                value={formData.acquisitionCost}
                onChange={handleChange}
                placeholder="e.g., 25000"
                min="0"
                step="0.01"
              />
              {errors.acquisitionCost && <div className="form-error">{errors.acquisitionCost}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Region *</label>
              <input
                type="text"
                name="region"
                className={`form-input ${errors.region ? 'error' : ''}`}
                value={formData.region}
                onChange={handleChange}
                placeholder="e.g., North"
                required
              />
              {errors.region && <div className="form-error">{errors.region}</div>}
            </div>
            
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : (editingVehicle ? 'Update' : 'Save')}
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

export default Vehicles;
