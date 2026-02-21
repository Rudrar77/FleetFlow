import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../App';

function Maintenance() {
  const [logs, setLogs] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPanel, setShowPanel] = useState(false);
  const [formData, setFormData] = useState({
    vehicleId: '',
    depotOrGarage: '',
    type: '',
    description: '',
    cost: '',
    serviceDate: ''
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  
  // Fleet Manager: Oversee vehicle health, asset lifecycle, and scheduling
  // Safety Officer: Monitor driver compliance, license expirations, and safety scores (NOT maintenance)
  const canCreateMaintenance = user?.role === 'Manager';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [logsRes, vehiclesRes] = await Promise.all([
        api.get('/maintenance'),
        api.get('/vehicles')
      ]);
      if (logsRes.data.success) setLogs(logsRes.data.data);
      if (vehiclesRes.data.success) setVehicles(vehiclesRes.data.data);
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
    
    // Depot/Garage validation
    if (!formData.depotOrGarage.trim()) {
      newErrors.depotOrGarage = 'Depot/Garage is required';
    } else if (formData.depotOrGarage.length < 3) {
      newErrors.depotOrGarage = 'Depot/Garage must be at least 3 characters';
    } else if (formData.depotOrGarage.length > 100) {
      newErrors.depotOrGarage = 'Depot/Garage must be less than 100 characters';
    }
    
    // Service Type validation
    if (!formData.type.trim()) {
      newErrors.type = 'Service type is required';
    } else if (formData.type.length < 3) {
      newErrors.type = 'Service type must be at least 3 characters';
    } else if (formData.type.length > 50) {
      newErrors.type = 'Service type must be less than 50 characters';
    }
    
    // Description validation
    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    } else if (formData.description.length < 10) {
      newErrors.description = 'Description must be at least 10 characters';
    } else if (formData.description.length > 500) {
      newErrors.description = 'Description must be less than 500 characters';
    }
    
    // Cost validation
    if (!formData.cost) {
      newErrors.cost = 'Cost is required';
    } else {
      const cost = parseFloat(formData.cost);
      if (isNaN(cost) || cost <= 0) {
        newErrors.cost = 'Cost must be a positive number';
      } else if (cost > 100000) {
        newErrors.cost = 'Cost cannot exceed Rs 100,000';
      }
    }
    
    // Service Date validation
    if (!formData.serviceDate) {
      newErrors.serviceDate = 'Service date is required';
    } else {
      const serviceDate = new Date(formData.serviceDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (serviceDate < today) {
        newErrors.serviceDate = 'Service date cannot be in the past';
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
      depotOrGarage: formData.depotOrGarage.trim(),
      type: formData.type.trim(),
      description: formData.description.trim(),
      cost: parseFloat(formData.cost),
      serviceDate: formData.serviceDate
    };

    try {
      const res = await api.post('/maintenance', data);
      if (res.data.success) {
        fetchData();
        closePanel();
      }
    } catch (err) {
      setErrors({ submit: err.response?.data?.message || 'Failed to create maintenance log' });
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (logId) => {
    try {
      const res = await api.put(`/maintenance/${logId}/complete`);
      if (res.data.success) {
        fetchData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to complete maintenance');
    }
  };

  const closePanel = () => {
    setShowPanel(false);
    setFormData({
      vehicleId: '',
      depotOrGarage: '',
      type: '',
      description: '',
      cost: '',
      serviceDate: ''
    });
    setErrors({});
  };

  const getStatusClass = (status) => {
    const statusMap = {
      'Active': 'status-inshop',
      'Completed': 'status-completed'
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
          <h3 className="table-title">Maintenance Logs</h3>
          {canCreateMaintenance && (
            <button className="btn btn-primary" onClick={() => { setErrors({}); setShowPanel(true); }}>
              Schedule New Service
            </button>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>Log ID</th>
              <th>Vehicle</th>
              <th>Event/Service</th>
              <th>Date</th>
              <th>Cost</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>ML-{log.id.slice(0, 8).toUpperCase()}</td>
                <td>{log.vehicle?.name || 'N/A'}</td>
                <td>{log.type}</td>
                <td>{new Date(log.serviceDate).toLocaleDateString()}</td>
                <td>Rs. {log.cost.toFixed(2)}</td>
                <td>
                  <span className={`status-pill ${getStatusClass(log.status)}`}>
                    {log.status}
                  </span>
                </td>
                <td>
                  {log.status === 'Active' && canCreateMaintenance && (
                    <button 
                      className="action-btn view"
                      onClick={() => handleComplete(log.id)}
                    >
                      Mark Complete
                    </button>
                  )}
                  {log.status === 'Completed' && (
                    <span style={{ color: '#6b7280', fontSize: '12px' }}>Completed</span>
                  )}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center">No maintenance logs found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Slide Panel with Validation */}
      <div className={`slide-panel ${showPanel ? 'open' : ''}`}>
        <div className="slide-panel-header">
          <h3 className="slide-panel-title">New Service</h3>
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
                {vehicles.filter(v => v.status !== 'Retired').map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.type}) - {v.status}
                  </option>
                ))}
              </select>
              {errors.vehicleId && <div className="form-error">{errors.vehicleId}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Depot/Garage *</label>
              <input
                type="text"
                name="depotOrGarage"
                className={`form-input ${errors.depotOrGarage ? 'error' : ''}`}
                value={formData.depotOrGarage}
                onChange={handleChange}
                placeholder="e.g., Central Garage"
                required
              />
              {errors.depotOrGarage && <div className="form-error">{errors.depotOrGarage}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Service Type *</label>
              <input
                type="text"
                name="type"
                className={`form-input ${errors.type ? 'error' : ''}`}
                value={formData.type}
                onChange={handleChange}
                placeholder="e.g., Oil Change"
                required
              />
              {errors.type && <div className="form-error">{errors.type}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Description *</label>
              <textarea
                name="description"
                className={`form-input ${errors.description ? 'error' : ''}`}
                value={formData.description}
                onChange={handleChange}
                placeholder="Describe the service in detail..."
                rows="3"
                required
              />
              {errors.description && <div className="form-error">{errors.description}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Cost (Rs) *</label>
              <input
                type="number"
                name="cost"
                className={`form-input ${errors.cost ? 'error' : ''}`}
                value={formData.cost}
                onChange={handleChange}
                placeholder="e.g., 150"
                min="0.01"
                step="0.01"
                required
              />
              {errors.cost && <div className="form-error">{errors.cost}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Service Date *</label>
              <input
                type="date"
                name="serviceDate"
                className={`form-input ${errors.serviceDate ? 'error' : ''}`}
                value={formData.serviceDate}
                onChange={handleChange}
                required
              />
              {errors.serviceDate && <div className="form-error">{errors.serviceDate}</div>}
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

export default Maintenance;
