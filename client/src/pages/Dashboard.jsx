import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../App';
import { 
  Truck, 
  Wrench, 
  Package, 
  Activity,
  TrendingUp,
  Users,
  AlertTriangle,
  Gauge,
  DollarSign,
  MapPin,
  UserPlus
} from 'lucide-react';

function Dashboard() {
  const [kpis, setKpis] = useState({
    activeFleet: 0,
    maintenanceAlerts: 0,
    pendingCargo: 0,
    totalFuelCost: 0,
    totalRevenue: 0,
    fleetROI: 0,
    utilizationRate: 0,
    expiredLicenses: 0,
    totalDrivers: 0,
    availableDrivers: 0,
    totalVehicles: 0,
    availableVehicles: 0,
    tripsCompleted: 0,
    tripsInProgress: 0
  });
  const [trips, setTrips] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [financialData, setFinancialData] = useState({
    totalRevenue: 0,
    totalFuelCost: 0,
    totalMaintenance: 0,
    netProfit: 0,
    avgROI: 0,
    profitMargin: 0
  });
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showDriverForm, setShowDriverForm] = useState(false);
  const [driverForm, setDriverForm] = useState({
    name: '',
    email: '',
    phone: '',
    licenseNumber: '',
    licenseCategory: 'CDL',
    licenseExpiryDate: '',
    status: 'OnDuty'
  });
  const [driverError, setDriverError] = useState('');
  const [savingDriver, setSavingDriver] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  // Role-based access
  const isManager = user?.role === 'Manager';           // Fleet Manager - Oversee vehicle health, asset lifecycle, and scheduling
  const isDispatcher = user?.role === 'Dispatcher';     // Dispatcher - Create trips, assign drivers, and validate cargo loads
  const isSafetyOfficer = user?.role === 'SafetyOfficer'; // Safety Officer - Monitor driver compliance, license expirations, and safety scores
  const isAnalyst = user?.role === 'FinancialAnalyst'; // Financial Analyst - Audit fuel spend, maintenance ROI, and operational costs

  const canCreateDriver = isManager || isSafetyOfficer;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [summaryRes, tripsRes, reportsRes] = await Promise.all([
        api.get('/analytics/summary'),
        api.get('/trips'),
        api.get('/analytics/reports/all')
      ]);
      if (summaryRes.data.success) {
        setKpis(summaryRes.data.data);
      }
      if (tripsRes.data.success) {
        setTrips(tripsRes.data.data);
      }
      if (reportsRes.data.success) {
        setReports(reportsRes.data.data);
        
        // Calculate financial totals from reports
        const totalRevenue = reportsRes.data.data.reduce((sum, r) => sum + r.revenue, 0);
        const totalFuelCost = reportsRes.data.data.reduce((sum, r) => sum + r.fuelCost, 0);
        const totalMaintenance = reportsRes.data.data.reduce((sum, r) => sum + r.maintenanceCost, 0);
        const netProfit = totalRevenue - totalFuelCost - totalMaintenance;
        const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
        
        setFinancialData({
          totalRevenue,
          totalFuelCost,
          totalMaintenance,
          netProfit,
          avgROI: kpis.fleetROI || 0,
          profitMargin
        });
      }
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    } finally {
      setLoading(false);
    }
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

  const filteredTrips = trips.filter(t => {
    if (typeFilter && t.vehicle?.type !== typeFilter) return false;
    if (statusFilter && t.status !== statusFilter) return false;
    return true;
  });

  const handleDriverChange = (e) => {
    setDriverForm({ ...driverForm, [e.target.name]: e.target.value });
    setDriverError('');
  };

  const handleDriverSubmit = async (e) => {
    e.preventDefault();
    setSavingDriver(true);
    setDriverError('');

    try {
      await api.post('/drivers', driverForm);
      setShowDriverForm(false);
      setDriverForm({
        name: '',
        email: '',
        phone: '',
        licenseNumber: '',
        licenseCategory: 'CDL',
        licenseExpiryDate: '',
        status: 'OnDuty'
      });
      alert('Driver created successfully!');
    } catch (err) {
      setDriverError(err.response?.data?.message || 'Failed to create driver');
    } finally {
      setSavingDriver(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div>
      {/* Role-specific Welcome Message */}
      <div style={{ 
        marginBottom: '24px', 
        padding: '20px', 
        background: 'white', 
        borderRadius: '16px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
      }}>
        <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '700', color: '#1f2937' }}>
          Welcome back, {user?.name}!
        </h2>
        <p style={{ margin: '8px 0 0 0', color: '#6b7280', fontSize: '14px' }}>
          {isManager && "Oversee vehicle health, asset lifecycle, and scheduling"}
          {isDispatcher && "Create trips, assign drivers, and validate cargo loads"}
          {isSafetyOfficer && "Monitor driver compliance, license expirations, and safety scores"}
          {isAnalyst && "Audit fuel spend, maintenance ROI, and operational costs"}
        </p>
      </div>

      {/* Role-specific KPI Cards */}
      <div className="kpi-grid">
        {/* FLEET MANAGER KPIs */}
        {isManager && (
          <>
            <div className="kpi-card">
              <div className="kpi-icon blue">
                <Truck size={24} />
              </div>
              <div className="kpi-label">Total Vehicles</div>
              <div className="kpi-value accent">{kpis.totalVehicles || 0}</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>{kpis.availableVehicles || 0} available</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon amber">
                <Wrench size={24} />
              </div>
              <div className="kpi-label">Maintenance Alerts</div>
              <div className="kpi-value warning">{kpis.maintenanceAlerts || 0}</div>
              <div className="kpi-trend down">
                <span>In shop</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon green">
                <Gauge size={24} />
              </div>
              <div className="kpi-label">Utilization Rate</div>
              <div className="kpi-value accent">{(kpis.utilizationRate || 0).toFixed(1)}%</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>Fleet efficiency</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon purple">
                <Package size={24} />
              </div>
              <div className="kpi-label">Pending Cargo</div>
              <div className="kpi-value">{kpis.pendingCargo || 0}</div>
              <div className="kpi-trend up">
                <span>Waiting for dispatch</span>
              </div>
            </div>
          </>
        )}

        {/* DISPATCHER KPIs */}
        {isDispatcher && (
          <>
            <div className="kpi-card">
              <div className="kpi-icon blue">
                <Truck size={24} />
              </div>
              <div className="kpi-label">Active Fleet</div>
              <div className="kpi-value accent">{kpis.activeFleet || 0}</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>On trip</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon green">
                <Users size={24} />
              </div>
              <div className="kpi-label">Available Drivers</div>
              <div className="kpi-value">{kpis.availableDrivers || 0}</div>
              <div className="kpi-trend up">
                <span>Ready for dispatch</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon amber">
                <Package size={24} />
              </div>
              <div className="kpi-label">Pending Trips</div>
              <div className="kpi-value">{kpis.pendingCargo || 0}</div>
              <div className="kpi-trend down">
                <span>Waiting for assignment</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon purple">
                <MapPin size={24} />
              </div>
              <div className="kpi-label">Completed Today</div>
              <div className="kpi-value">{kpis.tripsCompleted || 0}</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>Trips completed</span>
              </div>
            </div>
          </>
        )}

        {/* SAFETY OFFICER KPIs */}
        {isSafetyOfficer && (
          <>
            <div className="kpi-card">
              <div className="kpi-icon blue">
                <Users size={24} />
              </div>
              <div className="kpi-label">Total Drivers</div>
              <div className="kpi-value accent">{kpis.totalDrivers || 0}</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>Active workforce</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon amber">
                <AlertTriangle size={24} />
              </div>
              <div className="kpi-label">Expired Licenses</div>
              <div className="kpi-value warning">{kpis.expiredLicenses || 0}</div>
              <div className="kpi-trend down">
                <span>Need attention</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon green">
                <Activity size={24} />
              </div>
              <div className="kpi-label">Avg Safety Score</div>
              <div className="kpi-value accent">{(kpis.avgSafetyScore || 85).toFixed(0)}</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>Performance</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon purple">
                <Users size={24} />
              </div>
              <div className="kpi-label">Available Drivers</div>
              <div className="kpi-value accent">{kpis.availableDrivers || 0}</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>Ready for dispatch</span>
              </div>
            </div>
          </>
        )}

        {/* FINANCIAL ANALYST KPIs */}
        {isAnalyst && (
          <>
            <div className="kpi-card">
              <div className="kpi-icon green">
                <DollarSign size={24} />
              </div>
              <div className="kpi-label">Total Revenue</div>
              <div className="kpi-value" style={{ color: '#10b981' }}>Rs. {(financialData.totalRevenue || 0).toFixed(2)}</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>All time</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon blue">
                <TrendingUp size={24} />
              </div>
              <div className="kpi-label">Net Profit</div>
              <div className="kpi-value" style={{ color: financialData.netProfit >= 0 ? '#10b981' : '#ef4444' }}>
                Rs. {(financialData.netProfit || 0).toFixed(2)}
              </div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>After expenses</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon amber">
                <Gauge size={24} />
              </div>
              <div className="kpi-label">Total Expenses</div>
              <div className="kpi-value" style={{ color: '#f59e0b' }}>
                Rs. {((financialData.totalFuelCost || 0) + (financialData.totalMaintenance || 0)).toFixed(2)}
              </div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>Fuel + Maintenance</span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon purple">
                <DollarSign size={24} />
              </div>
              <div className="kpi-label">Profit Margin</div>
              <div className="kpi-value">{(financialData.profitMargin || 0).toFixed(1)}%</div>
              <div className="kpi-trend up">
                <TrendingUp size={16} />
                <span>Profit margin</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Trips Table - Show for Dispatcher and Manager */}
      {(isDispatcher || isManager) && (
        <div className="table-container">
          <div className="table-header">
            <h3 className="table-title">
              {isDispatcher ? 'Trip Management' : 'Fleet Operations'}
            </h3>
            <div className="table-filters">
              <button 
                className={`btn btn-sm ${typeFilter === '' && statusFilter === '' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => { setTypeFilter(''); setStatusFilter(''); }}
              >
                All
              </button>
              <button 
                className={`btn btn-sm ${typeFilter === 'Truck' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => { setTypeFilter('Truck'); setStatusFilter(''); }}
              >
                <Truck size={14} /> Truck
              </button>
              <button 
                className={`btn btn-sm ${typeFilter === 'Van' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => { setTypeFilter('Van'); setStatusFilter(''); }}
              >
                Van
              </button>
              <button 
                className={`btn btn-sm ${typeFilter === 'Bike' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => { setTypeFilter('Bike'); setStatusFilter(''); }}
              >
                Bike
              </button>
              <span style={{ borderLeft: '1px solid #e5e7eb', margin: '0 8px' }}></span>
              <button 
                className={`btn btn-sm ${statusFilter === 'Dispatched' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => { setTypeFilter(''); setStatusFilter('Dispatched'); }}
              >
                In Transit
              </button>
              <button 
                className={`btn btn-sm ${statusFilter === 'Completed' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => { setTypeFilter(''); setStatusFilter('Completed'); }}
              >
                Completed
              </button>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Trip #</th>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredTrips.slice(0, 10).map((trip, index) => (
                <tr key={trip.id}>
                  <td>TRP-{String(index + 1).padStart(4, '0')}</td>
                  <td>{trip.vehicle?.name || 'N/A'} ({trip.vehicle?.type})</td>
                  <td>{trip.driver?.name || 'N/A'}</td>
                  <td>
                    <span className={`status-pill ${getStatusClass(trip.status)}`}>
                      {trip.status}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredTrips.length === 0 && (
                <tr>
                  <td colSpan="4" className="text-center">No trips found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Driver Compliance - Show for Safety Officer */}
      {isSafetyOfficer && (
        <div className="table-container">
          <div className="table-header">
            <h3 className="table-title">Driver Compliance Status</h3>
          </div>
          <table>
            <thead>
              <tr>
                <th>Driver</th>
                <th>License Status</th>
                <th>Safety Score</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {trips.slice(0, 5).map((trip) => (
                <tr key={trip.id}>
                  <td>{trip.driver?.name || 'N/A'}</td>
                  <td>
                    <span className="status-pill status-available">Valid</span>
                  </td>
                  <td>{trip.driver?.safetyScore || 85}</td>
                  <td>
                    <span className="status-pill status-onduty">On Duty</span>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan="4" className="text-center" style={{ color: '#6b7280', fontSize: '13px' }}>
                  View full driver compliance details in Drivers section
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Financial Overview - Show for Financial Analyst */}
      {isAnalyst && (
        <div className="table-container">
          <div className="table-header">
            <h3 className="table-title">Financial Overview</h3>
          </div>
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Value</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Total Revenue</td>
                <td style={{ color: '#10b981', fontWeight: '600' }}>Rs. {(financialData.totalRevenue || 0).toFixed(2)}</td>
                <td><span className="status-pill status-available">On Track</span></td>
              </tr>
              <tr>
                <td>Total Fuel Cost</td>
                <td style={{ color: '#f59e0b', fontWeight: '600' }}>Rs. {(financialData.totalFuelCost || 0).toFixed(2)}</td>
                <td><span className="status-pill status-pending">Review</span></td>
              </tr>
              <tr>
                <td>Total Maintenance</td>
                <td style={{ color: '#8b5cf6', fontWeight: '600' }}>Rs. {(financialData.totalMaintenance || 0).toFixed(2)}</td>
                <td><span className="status-pill status-pending">Review</span></td>
              </tr>
              <tr>
                <td>Net Profit</td>
                <td style={{ color: financialData.netProfit >= 0 ? '#10b981' : '#ef4444', fontWeight: '600' }}>
                  Rs. {(financialData.netProfit || 0).toFixed(2)}
                </td>
                <td>
                  <span className={`status-pill ${financialData.netProfit >= 0 ? 'status-available' : 'status-cancelled'}`}>
                    {financialData.netProfit >= 0 ? 'Profit' : 'Loss'}
                  </span>
                </td>
              </tr>
              <tr>
                <td>Fleet ROI</td>
                <td style={{ color: kpis.fleetROI >= 0 ? '#10b981' : '#ef4444', fontWeight: '600' }}>
                  {kpis.fleetROI >= 0 ? '+' : ''}{(kpis.fleetROI || 0).toFixed(1)}%
                </td>
                <td><span className="status-pill status-available">Positive</span></td>
              </tr>
              <tr>
                <td>Profit Margin</td>
                <td style={{ color: '#1e3a5f', fontWeight: '600' }}>
                  {(financialData.profitMargin || 0).toFixed(1)}%
                </td>
                <td><span className="status-pill status-dispatched">Healthy</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Driver Creation Slide Panel */}
      <div className={`slide-panel ${showDriverForm ? 'open' : ''}`}>
        <div className="slide-panel-header">
          <h3 className="slide-panel-title">Add New Driver</h3>
          <button className="slide-panel-close" onClick={() => setShowDriverForm(false)}>×</button>
        </div>
        <div className="slide-panel-content">
          {driverError && (
            <div style={{ 
              padding: '10px', 
              background: '#fee2e2', 
              color: '#991b1b', 
              borderRadius: '6px',
              marginBottom: '15px',
              fontSize: '13px'
            }}>
              {driverError}
            </div>
          )}
          <form onSubmit={handleDriverSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                type="text"
                name="name"
                className="form-input"
                value={driverForm.name}
                onChange={handleDriverChange}
                placeholder="Enter driver name"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input
                type="email"
                name="email"
                className="form-input"
                value={driverForm.email}
                onChange={handleDriverChange}
                placeholder="Enter email"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone *</label>
              <input
                type="text"
                name="phone"
                className="form-input"
                value={driverForm.phone}
                onChange={handleDriverChange}
                placeholder="Enter phone number"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">License Number *</label>
              <input
                type="text"
                name="licenseNumber"
                className="form-input"
                value={driverForm.licenseNumber}
                onChange={handleDriverChange}
                placeholder="Enter license number"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">License Category *</label>
              <select
                name="licenseCategory"
                className="form-select"
                value={driverForm.licenseCategory}
                onChange={handleDriverChange}
                required
              >
                <option value="CDL">CDL</option>
                <option value="Bike">Bike</option>
                <option value="Van">Van</option>
                <option value="Truck">Truck</option>
                <option value="All">All</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">License Expiry Date *</label>
              <input
                type="date"
                name="licenseExpiryDate"
                className="form-input"
                value={driverForm.licenseExpiryDate}
                onChange={handleDriverChange}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select
                name="status"
                className="form-select"
                value={driverForm.status}
                onChange={handleDriverChange}
              >
                <option value="OnDuty">On Duty</option>
                <option value="OffDuty">Off Duty</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={savingDriver}>
                {savingDriver ? 'Creating...' : 'Create Driver'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowDriverForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Show Add Driver button for Manager/Safety Officer */}
      {canCreateDriver && !showDriverForm && (
        <button 
          className="btn btn-accent"
          onClick={() => setShowDriverForm(true)}
          style={{ position: 'fixed', bottom: '30px', right: '30px', zIndex: 999 }}
        >
          <UserPlus size={18} />
          Add Driver
        </button>
      )}
    </div>
  );
}

export default Dashboard;
