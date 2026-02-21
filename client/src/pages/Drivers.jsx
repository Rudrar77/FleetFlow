import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../App';

function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [showPanel, setShowPanel] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    licenseNumber: '',
    licenseCategory: 'CDL',
    licenseExpiryDate: '',
    status: 'OnDuty'
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  
  // Manager: Oversee vehicle health, asset lifecycle, and scheduling
  // Safety Officer: Monitor driver compliance, license expirations, and safety scores
  const canAddDriver = user?.role === 'Manager' || user?.role === 'SafetyOfficer';
  const canEditDriver = user?.role === 'Manager' || user?.role === 'SafetyOfficer';

  useEffect(() => {
    fetchDrivers();
  }, []);

  const fetchDrivers = async () => {
    try {
      const res = await api.get('/drivers');
      if (res.data.success) {
        setDrivers(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch drivers:', err);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    } else if (formData.name.length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    } else if (formData.name.length > 50) {
      newErrors.name = 'Name must be less than 50 characters';
    }
    
    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    
    // Phone validation
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone is required';
    } else if (!/^[\d\s\-\+\(\)]{10,20}$/.test(formData.phone)) {
      newErrors.phone = 'Please enter a valid phone number';
    }
    
    // License Number validation
    if (!formData.licenseNumber.trim()) {
      newErrors.licenseNumber = 'License number is required';
    } else if (formData.licenseNumber.length < 3) {
      newErrors.licenseNumber = 'License number must be at least 3 characters';
    } else if (formData.licenseNumber.length > 20) {
      newErrors.licenseNumber = 'License number must be less than 20 characters';
    }
    
    // License Category validation
    if (!formData.licenseCategory) {
      newErrors.licenseCategory = 'License category is required';
    }
    
    // License Expiry validation
    if (!formData.licenseExpiryDate) {
      newErrors.licenseExpiryDate = 'License expiry date is required';
    } else {
      const expiryDate = new Date(formData.licenseExpiryDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (expiryDate < today) {
        // If license is expired, we allow the update but will set status to suspended
        // The backend will handle setting the status to suspended automatically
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
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      licenseNumber: formData.licenseNumber.trim(),
      licenseCategory: formData.licenseCategory,
      licenseExpiryDate: formData.licenseExpiryDate,
      status: formData.status
    };

    try {
      if (editingDriver) {
        // Update existing driver
        const res = await api.put(`/drivers/${editingDriver.id}`, data);
        if (res.data.success) {
          fetchDrivers();
          closePanel();
        }
      } else {
        // Create new driver
        const res = await api.post('/drivers', data);
        if (res.data.success) {
          fetchDrivers();
          closePanel();
        }
      }
    } catch (err) {
      setErrors({ submit: err.response?.data?.message || 'Failed to save driver' });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (driverId, newStatus) => {
    try {
      const res = await api.put(`/drivers/${driverId}`, { status: newStatus });
      if (res.data.success) {
        fetchDrivers();
      }
    } catch (err) {
      alert('Failed to update driver status');
    }
  };

  const handleEdit = (driver) => {
    if (!canEditDriver) return;
    setEditingDriver(driver);
    setFormData({
      name: driver.name,
      email: driver.email,
      phone: driver.phone,
      licenseNumber: driver.licenseNumber,
      licenseCategory: driver.licenseCategory,
      licenseExpiryDate: driver.licenseExpiryDate ? driver.licenseExpiryDate.split('T')[0] : '',
      status: driver.status
    });
    setErrors({});
    setShowPanel(true);
  };

  const closePanel = () => {
    setShowPanel(false);
    setEditingDriver(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      licenseNumber: '',
      licenseCategory: 'CDL',
      licenseExpiryDate: '',
      status: 'OnDuty'
    });
    setErrors({});
  };

  const isLicenseExpiringSoon = (expiryDate) => {
    const expiry = new Date(expiryDate);
    const now = new Date();
    const daysUntilExpiry = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
    return daysUntilExpiry <= 30;
  };

  const isLicenseExpired = (expiryDate) => {
    return new Date(expiryDate) < new Date();
  };

  const getCredibility = (driver) => {
    const score = driver.safetyScore || 0;
    if (score >= 90) return 'High';
    if (score >= 70) return 'Medium';
    return 'Low';
  };

  const getStatusClass = (status) => {
    const statusMap = {
      'OnDuty': 'status-onduty',
      'OffDuty': 'status-draft',
      'Suspended': 'status-suspended'
    };
    return statusMap[status] || '';
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  const openCreatePanel = () => {
    setEditingDriver(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      licenseNumber: '',
      licenseCategory: 'CDL',
      licenseExpiryDate: '',
      status: 'OnDuty'
    });
    setErrors({});
    setShowPanel(true);
  };

  return (
    <div>
      <div className="table-container">
        <div className="table-header">
          <h3 className="table-title">Drivers</h3>
          {canAddDriver && (
            <button className="btn btn-primary" onClick={openCreatePanel}>
              + New Driver
            </button>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Licensed</th>
              <th>Expiry</th>
              <th>Promotion Rate</th>
              <th>Safety Score</th>
              <th>Max Expense</th>
              <th>Credibility</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {drivers.map((driver) => {
              const expired = isLicenseExpired(driver.licenseExpiryDate);
              const expiringSoon = isLicenseExpiringSoon(driver.licenseExpiryDate);
              const isBlocked = expired || expiringSoon || driver.status === 'Suspended';
              
              return (
                <tr 
                  key={driver.id} 
                  onClick={() => setSelectedDriver(driver)}
                  style={{ cursor: 'pointer' }}
                >
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {driver.name}
                      {isBlocked && <span className="blocked-badge">Blocked</span>}
                    </div>
                  </td>
                  <td>{driver.licenseNumber}</td>
                  <td style={{ 
                    color: expired || expiringSoon ? '#991b1b' : 'inherit',
                    fontWeight: expired || expiringSoon ? '600' : 'normal'
                  }}>
                    {new Date(driver.licenseExpiryDate).toLocaleDateString()}
                  </td>
                  <td>85%</td>
                  <td>
                    <span style={{ 
                      fontWeight: '600',
                      color: driver.safetyScore >= 80 ? '#065f46' : 
                             driver.safetyScore >= 50 ? '#92400e' : '#991b1b'
                    }}>
                      {driver.safetyScore}
                    </span>
                  </td>
                  <td>Rs. 1,500</td>
                  <td>
                    <span className={`status-pill ${getCredibility(driver) === 'High' ? 'status-available' : getCredibility(driver) === 'Medium' ? 'status-pending' : 'status-cancelled'}`}>
                      {getCredibility(driver)}
                    </span>
                  </td>
                  <td>
                    {canEditDriver ? (
                      <select
                        className="form-select"
                        style={{ width: '120px', padding: '6px' }}
                        value={driver.status}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleStatusChange(driver.id, e.target.value);
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <option value="OnDuty">On Duty</option>
                        <option value="OffDuty">Off Duty</option>
                        <option value="Suspended">Suspended</option>
                      </select>
                    ) : (
                      <span className={`status-pill ${getStatusClass(driver.status)}`}>
                        {driver.status}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {drivers.length === 0 && (
              <tr>
                <td colSpan="8" className="text-center">No drivers found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Slide Panel for Create/Edit Driver */}
      <div className={`slide-panel ${showPanel ? 'open' : ''}`}>
        <div className="slide-panel-header">
          <h3 className="slide-panel-title">{editingDriver ? 'Edit Driver' : 'New Driver'}</h3>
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
              <label className="form-label">Full Name *</label>
              <input
                type="text"
                name="name"
                className={`form-input ${errors.name ? 'error' : ''}`}
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter driver name"
                required
              />
              {errors.name && <div className="form-error">{errors.name}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input
                type="email"
                name="email"
                className={`form-input ${errors.email ? 'error' : ''}`}
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter email address"
                required
              />
              {errors.email && <div className="form-error">{errors.email}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Phone *</label>
              <input
                type="text"
                name="phone"
                className={`form-input ${errors.phone ? 'error' : ''}`}
                value={formData.phone}
                onChange={handleChange}
                placeholder="e.g., 555-0101"
                required
              />
              {errors.phone && <div className="form-error">{errors.phone}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">License Number *</label>
              <input
                type="text"
                name="licenseNumber"
                className={`form-input ${errors.licenseNumber ? 'error' : ''}`}
                value={formData.licenseNumber}
                onChange={handleChange}
                placeholder="e.g., DL001"
                required
              />
              {errors.licenseNumber && <div className="form-error">{errors.licenseNumber}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">License Category *</label>
              <select
                name="licenseCategory"
                className={`form-select ${errors.licenseCategory ? 'error' : ''}`}
                value={formData.licenseCategory}
                onChange={handleChange}
                required
              >
                <option value="CDL">CDL</option>
                <option value="Bike">Bike</option>
                <option value="Van">Van</option>
                <option value="Truck">Truck</option>
                <option value="All">All</option>
              </select>
              {errors.licenseCategory && <div className="form-error">{errors.licenseCategory}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">License Expiry Date *</label>
              <input
                type="date"
                name="licenseExpiryDate"
                className={`form-input ${errors.licenseExpiryDate ? 'error' : ''}`}
                value={formData.licenseExpiryDate}
                onChange={handleChange}
                required
              />
              {errors.licenseExpiryDate && <div className="form-error">{errors.licenseExpiryDate}</div>}
            </div>
            
            <div className="form-group">
              <label className="form-label">Status</label>
              <select
                name="status"
                className="form-select"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="OnDuty">On Duty</option>
                <option value="OffDuty">Off Duty</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
            
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : (editingDriver ? 'Update Driver' : 'Create Driver')}
              </button>
              <button type="button" className="btn btn-outline" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Driver Detail Modal */}
      {selectedDriver && (
        <div className="modal-overlay" onClick={() => setSelectedDriver(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Driver Details</h3>
              <button className="modal-close" onClick={() => setSelectedDriver(null)}>&times;</button>
            </div>
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <h4>{selectedDriver.name}</h4>
                {canEditDriver && (
                  <button className="btn btn-sm btn-outline" onClick={() => { handleEdit(selectedDriver); setSelectedDriver(null); }}>
                    Edit
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>Email</div>
                  <div>{selectedDriver.email}</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>Phone</div>
                  <div>{selectedDriver.phone}</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>License Number</div>
                  <div>{selectedDriver.licenseNumber}</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>License Category</div>
                  <div>{selectedDriver.licenseCategory}</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>License Expiry</div>
                  <div style={{ 
                    color: isLicenseExpired(selectedDriver.licenseExpiryDate) || isLicenseExpiringSoon(selectedDriver.licenseExpiryDate) ? '#991b1b' : 'inherit',
                    fontWeight: isLicenseExpired(selectedDriver.licenseExpiryDate) || isLicenseExpiringSoon(selectedDriver.licenseExpiryDate) ? '600' : 'normal'
                  }}>
                    {new Date(selectedDriver.licenseExpiryDate).toLocaleDateString()}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>Safety Score</div>
                  <div style={{ fontWeight: '600', color: selectedDriver.safetyScore >= 80 ? '#065f46' : '#991b1b' }}>
                    {selectedDriver.safetyScore}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>Status</div>
                  <span className={`status-pill ${getStatusClass(selectedDriver.status)}`}>
                    {selectedDriver.status}
                  </span>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#6b7280' }}>Credibility</div>
                  <span className={`status-pill ${getCredibility(selectedDriver) === 'High' ? 'status-available' : getCredibility(selectedDriver) === 'Medium' ? 'status-pending' : 'status-cancelled'}`}>
                    {getCredibility(selectedDriver)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Drivers;
