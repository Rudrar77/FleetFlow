import { useState } from 'react';
import { useAuth } from '../App';
import api from '../api';

function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    role: 'Manager'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const res = await api.post('/auth/login', {
          email: formData.email,
          password: formData.password
        });
        if (res.data.success) {
          login(res.data.data.token, res.data.data.user);
        }
      } else {
        const res = await api.post('/auth/register', formData);
        if (res.data.success) {
          setIsLogin(true);
          setError('Registration successful! Please login.');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-panel auth-panel-left">
        <div className="auth-logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <h1 className="auth-title">FleetFlow</h1>
        <p className="auth-subtitle">Modular Fleet & Logistics Management</p>
      </div>
      <div className="auth-panel auth-panel-right">
        <div className="auth-form">
          <div className="auth-tabs">
            <button 
              className={`auth-tab ${isLogin ? 'active' : ''}`}
              onClick={() => setIsLogin(true)}
            >
              Login
            </button>
            <button 
              className={`auth-tab ${!isLogin ? 'active' : ''}`}
              onClick={() => setIsLogin(false)}
            >
              Register
            </button>
          </div>
          
          <h2 className="auth-form-title">
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h2>
          
          {error && (
            <div style={{ 
              padding: '10px', 
              background: '#fee2e2', 
              color: '#991b1b', 
              borderRadius: '6px',
              marginBottom: '15px',
              fontSize: '13px'
            }}>
              {error}
            </div>
          )}
          
          <form onSubmit={handleSubmit}>
            {!isLogin && (
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  name="name"
                  className="form-input"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  required={!isLogin}
                />
              </div>
            )}
            
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                name="email"
                className="form-input"
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter your email"
                required
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                name="password"
                className="form-input"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                required
              />
            </div>
            
            {!isLogin && (
              <div className="form-group">
                <label className="form-label">Role</label>
                <select
                  name="role"
                  className="form-select"
                  value={formData.role}
                  onChange={handleChange}
                >
                  <option value="Manager">Manager</option>
                  <option value="Dispatcher">Dispatcher</option>
                  <option value="SafetyOfficer">Safety Officer</option>
                  <option value="FinancialAnalyst">Financial Analyst</option>
                </select>
              </div>
            )}
            
            <button 
              type="submit" 
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              disabled={loading}
            >
              {loading ? 'Please wait...' : (isLogin ? 'Login' : 'Register')}
            </button>
          </form>
          
          <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '13px', color: '#6b7280', background: '#f3f4f6', padding: '15px', borderRadius: '8px' }}>
            <p style={{ fontWeight: '600', marginBottom: '8px' }}>Demo Credentials:</p>
            <p style={{ margin: '4px 0' }}><strong>Manager:</strong> manager@fleetflow.com / password123</p>
            <p style={{ margin: '4px 0' }}><strong>Dispatcher:</strong> dispatcher@fleetflow.com / password123</p>
            <p style={{ margin: '4px 0' }}><strong>Safety Officer:</strong> safety@fleetflow.com / password123</p>
            <p style={{ margin: '4px 0' }}><strong>Analyst:</strong> analyst@fleetflow.com / password123</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
