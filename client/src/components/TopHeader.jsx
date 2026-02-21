import { useNavigate } from 'react-router-dom';
import { Plus, LogOut, Truck, UserPlus, ClipboardList, DollarSign, Gauge, Users } from 'lucide-react';

function TopHeader({ currentPage, onLogout, user }) {
  const navigate = useNavigate();

  // Role definitions based on user feedback
  const isManager = user?.role === 'Manager';           // Fleet Manager - Oversee vehicle health, asset lifecycle, and scheduling
  const isDispatcher = user?.role === 'Dispatcher';     // Dispatcher - Create trips, assign drivers, and validate cargo loads
  const isSafetyOfficer = user?.role === 'SafetyOfficer'; // Safety Officer - Monitor driver compliance, license expirations, and safety scores
  const isAnalyst = user?.role === 'FinancialAnalyst'; // Financial Analyst - Audit fuel spend, maintenance ROI, and operational costs

  // Get role description
  const getRoleDescription = () => {
    switch (user?.role) {
      case 'Manager': return 'Fleet Manager';
      case 'Dispatcher': return 'Dispatcher';
      case 'SafetyOfficer': return 'Safety Officer';
      case 'FinancialAnalyst': return 'Financial Analyst';
      default: return user?.role || 'User';
    }
  };

  return (
    <header className="main-header">
      <h1 className="page-title">{currentPage}</h1>
      <div className="header-actions">
        {currentPage === 'Dashboard' && (
          <>
            {/* FLEET MANAGER: Oversee vehicle health, asset lifecycle, and scheduling */}
            {isManager && (
              <>
                <button className="btn btn-accent" onClick={() => navigate('/vehicles')}>
                  <Truck size={16} />
                  New Vehicle
                </button>
                <button className="btn btn-outline" onClick={() => navigate('/drivers')}>
                  <UserPlus size={16} />
                  New Driver
                </button>
              </>
            )}
            
            {/* DISPATCHER: Create trips, assign drivers, and validate cargo loads */}
            {isDispatcher && (
              <button className="btn btn-primary" onClick={() => navigate('/trips')}>
                <Plus size={16} />
                New Trip
              </button>
            )}
          </>
        )}
        
        {/* SAFETY OFFICER: Monitor driver compliance, license expirations, and safety scores */}
        {currentPage === 'Dashboard' && isSafetyOfficer && (
          <button className="btn btn-outline" onClick={() => navigate('/drivers')}>
            <Users size={16} />
            Check Compliance
          </button>
        )}
        
        {/* FINANCIAL ANALYST: Audit fuel spend, maintenance ROI, and operational costs */}
        {currentPage === 'Dashboard' && isAnalyst && (
          <button className="btn btn-outline" onClick={() => navigate('/analytics')}>
            <DollarSign size={16} />
            View Reports
          </button>
        )}
        
        {/* User info with role */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: '15px' }}>
          <span style={{ fontSize: '14px', color: '#6b7280', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {user?.name} 
            <span style={{ 
              padding: '2px 10px', 
              background: isManager ? '#dbeafe' : isDispatcher ? '#dcfce7' : isSafetyOfficer ? '#fef3c7' : '#f3e8ff',
              color: isManager ? '#1e40af' : isDispatcher ? '#166534' : isSafetyOfficer ? '#92400e' : '#7c3aed',
              borderRadius: '20px', 
              fontSize: '11px', 
              fontWeight: '600' 
            }}>
              {getRoleDescription()}
            </span>
          </span>
          <button 
            className="btn btn-outline btn-sm" 
            onClick={onLogout}
            style={{ padding: '8px 12px' }}
          >
            <LogOut size={14} />
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}

export default TopHeader;
