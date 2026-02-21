import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Truck, 
  Send, 
  Wrench, 
  Fuel, 
  Users, 
  BarChart3,
  Zap,
  ClipboardCheck,
  DollarSign
} from 'lucide-react';

function Sidebar({ user }) {
  const isManager = user?.role === 'Manager';          // Fleet Manager - Vehicle & asset management
  const isDispatcher = user?.role === 'Dispatcher';    // Dispatcher - Trip planning & driver allocation
  const isSafetyOfficer = user?.role === 'SafetyOfficer'; // Safety Officer - Compliance & driver performance
  const isAnalyst = user?.role === 'FinancialAnalyst'; // Financial Analyst - Cost control & profitability

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">
            <Zap size={28} />
          </div>
          <span className="sidebar-logo-text">FleetFlow</span>
        </div>
      </div>
      
      <nav className="sidebar-nav">
        {/* ALL ROLES: Dashboard - fleet overview */}
        <div className="sidebar-section">
          <div className="sidebar-section-title">Overview</div>
          
          <NavLink to="/" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={20} />
            <span>Dashboard</span>
          </NavLink>
        </div>
        
        {/* FLEET MANAGER: Oversee vehicle health, asset lifecycle, and scheduling */}
        {isManager && (
          <div className="sidebar-section">
            <div className="sidebar-section-title">Fleet Management</div>
            
            {/* Oversee vehicle health, track fleet availability, manage lifecycle */}
            <NavLink to="/vehicles" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Truck size={20} />
              <span>Vehicle Registry</span>
            </NavLink>
            
            {/* Track maintenance schedules for asset lifecycle */}
            <NavLink to="/maintenance" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Wrench size={20} />
              <span>Maintenance Scheduling</span>
            </NavLink>
            
            {/* Track fuel expenses for asset lifecycle */}
            <NavLink to="/fuel" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Fuel size={20} />
              <span>Fuel & Operational Costs</span>
            </NavLink>
          </div>
        )}
        
        {/* DISPATCHER: Create trips, assign drivers, and validate cargo loads */}
        {isDispatcher && (
          <div className="sidebar-section">
            <div className="sidebar-section-title">Operations</div>
            
            {/* Create and schedule trips, assign drivers and vehicles */}
            <NavLink to="/trips" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Send size={20} />
              <span>Trip Dispatcher</span>
            </NavLink>
            
            {/* View vehicle availability to assign drivers and validate loads */}
            <NavLink to="/vehicles" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Truck size={20} />
              <span>Vehicle Availability</span>
            </NavLink>
            
            {/* View driver availability to assign drivers and validate loads */}
            <NavLink to="/drivers" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Users size={20} />
              <span>Driver Availability</span>
            </NavLink>
          </div>
        )}
        
        {/* SAFETY OFFICER: Monitor driver compliance, license expirations, and safety scores */}
        {isSafetyOfficer && (
          <div className="sidebar-section">
            <div className="sidebar-section-title">Safety & Compliance</div>
            
            {/* Monitor driver compliance, license expirations, and safety scores */}
            <NavLink to="/drivers" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Users size={20} />
              <span>Driver Compliance</span>
            </NavLink>
            
            {/* Monitor vehicle health for safety */}
            <NavLink to="/maintenance" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <ClipboardCheck size={20} />
              <span>Safety Checks</span>
            </NavLink>
          </div>
        )}
        
        {/* FINANCIAL ANALYST: Audit fuel spend, maintenance ROI, and operational costs */}
        {isAnalyst && (
          <div className="sidebar-section">
            <div className="sidebar-section-title">Financials</div>
            
            {/* Audit fuel spend, maintenance ROI, and operational costs */}
            <NavLink to="/fuel" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <DollarSign size={20} />
              <span>Expense Analysis</span>
            </NavLink>
            
            {/* View analytics for ROI calculations */}
            <NavLink to="/analytics" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <BarChart3 size={20} />
              <span>Financial Reports</span>
            </NavLink>
          </div>
        )}
      </nav>
      
      {/* User Profile */}
      <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <div style={{ 
          padding: '16px', 
          background: 'rgba(255,255,255,0.05)', 
          borderRadius: '12px',
          textAlign: 'center'
        }}>
          <div style={{ 
            width: '48px', 
            height: '48px', 
            borderRadius: '50%', 
            background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px',
            fontSize: '20px',
            fontWeight: '700',
            color: 'white'
          }}>
            {user?.name?.charAt(0) || 'U'}
          </div>
          <div style={{ color: 'white', fontWeight: '600', fontSize: '14px', marginBottom: '4px' }}>
            {user?.name || 'User'}
          </div>
          <div style={{ 
            fontSize: '11px', 
            textTransform: 'capitalize',
            background: isManager ? '#dbeafe' : isDispatcher ? '#dcfce7' : isSafetyOfficer ? '#fef3c7' : '#f3e8ff',
            color: isManager ? '#1e40af' : isDispatcher ? '#166534' : isSafetyOfficer ? '#92400e' : '#7c3aed',
            padding: '2px 8px',
            borderRadius: '4px',
            display: 'inline-block'
          }}>
            {user?.role === 'Manager' && 'Fleet Manager'}
            {user?.role === 'Dispatcher' && 'Dispatcher'}
            {user?.role === 'SafetyOfficer' && 'Safety Officer'}
            {user?.role === 'FinancialAnalyst' && 'Financial Analyst'}
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
