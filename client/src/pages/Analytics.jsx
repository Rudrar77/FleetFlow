import { useState, useEffect } from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import api from '../api';
import { useAuth } from '../App';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend);

function Analytics() {
  const { user } = useAuth();
  const [summary, setSummary] = useState({});
  const [reports, setReports] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleAnalytics, setVehicleAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1
  });

  // Role-based access control
  const isManager = user?.role === 'Manager';
  const isFinancialAnalyst = user?.role === 'FinancialAnalyst';
  const canExportReports = isManager || isFinancialAnalyst;
  
  // Financial Analyst: Audit fuel spend, maintenance ROI, and operational costs
  // Manager: Full access to all analytics
  const isFinancialView = isManager || isFinancialAnalyst;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [summaryRes, reportsRes, vehiclesRes] = await Promise.all([
        api.get('/analytics/summary'),
        api.get('/analytics/reports/all'),
        api.get('/vehicles')
      ]);
      if (summaryRes.data.success) setSummary(summaryRes.data.data);
      if (reportsRes.data.success) setReports(reportsRes.data.data);
      if (vehiclesRes.data.success) {
        setVehicles(vehiclesRes.data.data);
        
        // Fetch analytics for all vehicles
        const activeVehicles = vehiclesRes.data.data.filter(v => v.status !== 'Retired');
        const analyticsPromises = activeVehicles.map(vehicle => 
          api.get(`/analytics/vehicle/${vehicle.id}`).catch(() => ({ data: { success: false, data: { totalFuelCost: 0, totalMaintenanceCost: 0, totalRevenue: 0, roi: 0 } } }))
        );
        const analyticsResults = await Promise.all(analyticsPromises);
        const analyticsMap = {};
        activeVehicles.forEach((vehicle, index) => {
          if (analyticsResults[index].data.success) {
            analyticsMap[vehicle.id] = analyticsResults[index].data.data;
          } else {
            analyticsMap[vehicle.id] = { totalFuelCost: 0, totalMaintenanceCost: 0, totalRevenue: 0, roi: 0 };
          }
        });
        setVehicleAnalytics(analyticsMap);
      }
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    const csvData = reports.map(r => ({
      Month: r.month,
      Year: r.year,
      Revenue: r.revenue,
      'Fuel Cost': r.fuelCost,
      Maintenance: r.maintenanceCost,
      'Net Profit': r.netProfit
    }));
    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fleetflow-report-${selectedDate.year}-${selectedDate.month}.csv`;
    a.click();
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text('FleetFlow Financial Report', 14, 20);
    doc.text(`Period: ${selectedDate.month}/${selectedDate.year}`, 14, 30);
    
    const tableData = reports.slice(0, 6).map(r => [
      r.month,
      `Rs. ${r.revenue.toFixed(2)}`,
      `Rs. ${r.fuelCost.toFixed(2)}`,
      `Rs. ${r.maintenanceCost.toFixed(2)}`,
      `Rs. ${r.netProfit.toFixed(2)}`
    ]);
    
    doc.autoTable({
      head: [['Month', 'Revenue (Rs)', 'Fuel Cost (Rs)', 'Maintenance (Rs)', 'Net Profit (Rs)']],
      body: tableData,
      startY: 40
    });
    
    doc.save(`fleetflow-report-${selectedDate.year}-${selectedDate.month}.pdf`);
  };

  // Calculate totals from reports
  const totalRevenue = reports.reduce((sum, r) => sum + r.revenue, 0);
  const totalFuelCost = reports.reduce((sum, r) => sum + r.fuelCost, 0);
  const totalMaintenance = reports.reduce((sum, r) => sum + r.maintenanceCost, 0);
  const totalNetProfit = reports.reduce((sum, r) => sum + r.netProfit, 0);
  
  // Fleet metrics
  const totalVehiclesCount = vehicles.length;
  const activeVehicles = vehicles.filter(v => v.status === 'OnTrip').length;
  const availableVehicles = vehicles.filter(v => v.status === 'Available').length;
  const inShopVehicles = vehicles.filter(v => v.status === 'InShop').length;
  
  // Calculate average ROI from vehicles
  const vehicleROIs = Object.values(vehicleAnalytics).map(v => v.roi || 0);
  const avgROI = vehicleROIs.length > 0 
    ? vehicleROIs.reduce((a, b) => a + b, 0) / vehicleROIs.length 
    : 0;

  // Chart data for Revenue vs Expenses
  const revenueVsExpensesData = {
    labels: reports.slice(0, 6).reverse().map(r => r.month),
    datasets: [
      {
        label: 'Revenue (Rs)',
        data: reports.slice(0, 6).reverse().map(r => r.revenue),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.4
      },
      {
        label: 'Expenses (Rs)',
        data: reports.slice(0, 6).reverse().map(r => r.fuelCost + r.maintenanceCost),
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  // Chart data for Expense Breakdown (Pie Chart)
  const expenseBreakdownData = {
    labels: ['Fuel Cost', 'Maintenance'],
    datasets: [
      {
        data: [totalFuelCost, totalMaintenance],
        backgroundColor: ['#f59e0b', '#8b5cf6'],
        borderColor: ['#d97706', '#7c3aed'],
        borderWidth: 1
      }
    ]
  };

  // Chart data for Net Profit Trend
  const netProfitData = {
    labels: reports.slice(0, 6).reverse().map(r => r.month),
    datasets: [
      {
        label: 'Net Profit (Rs)',
        data: reports.slice(0, 6).reverse().map(r => r.netProfit),
        borderColor: '#06b6d4',
        backgroundColor: 'rgba(6, 182, 212, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  // Chart data for Top Costliest Vehicles
  const costliestVehiclesData = {
    labels: vehicles.slice(0, 5).map(v => v.name),
    datasets: [
      {
        label: 'Total Cost (Rs)',
        data: vehicles.slice(0, 5).map(v => {
          const analytics = vehicleAnalytics[v.id];
          if (analytics) {
            return analytics.totalFuelCost + analytics.totalMaintenanceCost;
          }
          return 0;
        }),
        backgroundColor: ['#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#10b981']
      }
    ]
  };

  // Fleet Status Chart
  const fleetStatusData = {
    labels: ['On Trip', 'Available', 'In Shop', 'Retired'],
    datasets: [
      {
        data: [activeVehicles, availableVehicles, inShopVehicles, vehicles.filter(v => v.status === 'Retired').length],
        backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#6b7280'],
        borderColor: ['#059669', '#2563eb', '#d97706', '#4b5563'],
        borderWidth: 1
      }
    ]
  };

  const lineOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' }
    },
    scales: {
      y: { beginAtZero: true }
    }
  };

  const barOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' }
    },
    scales: {
      y: { beginAtZero: true }
    }
  };

  const doughnutOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'right' }
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      {/* Financial Overview Section - For Financial Analysts and Managers */}
      {isFinancialView && (
        <>
          <h2 style={{ marginBottom: '20px', color: '#1e3a5f' }}>Financial Overview</h2>
          
          {/* Financial KPI Cards */}
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Total Revenue</div>
              <div className="kpi-value" style={{ color: '#10b981' }}>Rs. {totalRevenue.toFixed(2)}</div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Income generated</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Fuel Cost</div>
              <div className="kpi-value" style={{ color: '#f59e0b' }}>Rs. {totalFuelCost.toFixed(2)}</div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Fuel expenses</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Maintenance</div>
              <div className="kpi-value" style={{ color: '#8b5cf6' }}>Rs. {totalMaintenance.toFixed(2)}</div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Service costs</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Net Profit</div>
              <div className="kpi-value" style={{ color: totalNetProfit >= 0 ? '#10b981' : '#ef4444' }}>
                Rs. {totalNetProfit.toFixed(2)}
              </div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>After expenses</div>
            </div>
          </div>

          {/* Additional Financial Metrics */}
          <div className="kpi-grid" style={{ marginTop: '20px' }}>
            <div className="kpi-card">
              <div className="kpi-label">Fleet ROI</div>
              <div className="kpi-value success">
                {avgROI >= 0 ? '+' : ''}{avgROI.toFixed(1)}%
              </div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Return on assets</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Profit Margin</div>
              <div className="kpi-value accent">
                {totalRevenue > 0 ? ((totalNetProfit / totalRevenue) * 100).toFixed(1) : 0}%
              </div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Profit margin</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Cost per Vehicle</div>
              <div className="kpi-value">
                Rs. {totalVehiclesCount > 0 ? ((totalFuelCost + totalMaintenance) / totalVehiclesCount).toFixed(2) : 0}
              </div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Avg cost/vehicle</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Revenue per Trip</div>
              <div className="kpi-value">
                Rs. {summary.tripsCompleted > 0 ? (totalRevenue / summary.tripsCompleted).toFixed(2) : 0}
              </div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Avg trip revenue</div>
            </div>
          </div>

          {/* Financial Charts Row 1 */}
          <div className="charts-grid" style={{ marginTop: '30px' }}>
            <div className="chart-card">
              <h3 className="chart-title">Revenue vs Expenses</h3>
              <Line data={revenueVsExpensesData} options={lineOptions} />
            </div>
            <div className="chart-card">
              <h3 className="chart-title">Expense Breakdown</h3>
              <div style={{ maxHeight: '300px', display: 'flex', justifyContent: 'center' }}>
                <Doughnut data={expenseBreakdownData} options={doughnutOptions} />
              </div>
            </div>
          </div>

          {/* Net Profit Trend */}
          <div className="chart-card" style={{ marginTop: '20px' }}>
            <h3 className="chart-title">Net Profit Trend</h3>
            <Line data={netProfitData} options={lineOptions} />
          </div>
        </>
      )}

      {/* Fleet Overview Section - For All Users */}
      <h2 style={{ marginTop: '30px', marginBottom: '20px', color: '#1e3a5f' }}>Fleet Overview</h2>
      
      {/* Fleet KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Vehicles</div>
          <div className="kpi-value">{totalVehiclesCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Fleet</div>
          <div className="kpi-value success">{activeVehicles}</div>
          <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>On trip</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Available</div>
          <div className="kpi-value accent">{availableVehicles}</div>
          <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>Ready</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">In Maintenance</div>
          <div className="kpi-value" style={{ color: '#f59e0b' }}>{inShopVehicles}</div>
          <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>In shop</div>
        </div>
      </div>

      {/* Fleet Charts */}
      <div className="charts-grid" style={{ marginTop: '20px' }}>
        <div className="chart-card">
          <h3 className="chart-title">Fleet Status</h3>
          <div style={{ maxHeight: '300px', display: 'flex', justifyContent: 'center' }}>
            <Doughnut data={fleetStatusData} options={doughnutOptions} />
          </div>
        </div>
        <div className="chart-card">
          <h3 className="chart-title">Top 5 Costliest Vehicles</h3>
          <Bar data={costliestVehiclesData} options={barOptions} />
        </div>
      </div>

      {/* Export Buttons and Month Picker - Only for Manager and Financial Analyst */}
      {canExportReports && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '30px', marginBottom: '15px' }}>
          <div className="month-picker">
            <label>Filter by:</label>
            <input
              type="number"
              value={selectedDate.year}
              onChange={(e) => setSelectedDate({ ...selectedDate, year: parseInt(e.target.value) })}
              min="2020"
              max="2030"
              style={{ width: '80px' }}
            />
            <select
              value={selectedDate.month}
              onChange={(e) => setSelectedDate({ ...selectedDate, month: parseInt(e.target.value) })}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="export-btns">
            <button className="btn btn-outline" onClick={exportCSV}>
              Export CSV
            </button>
            <button className="btn btn-primary" onClick={exportPDF}>
              Export PDF
            </button>
          </div>
        </div>
      )}

      {/* Financial Summary Table */}
      <div className="table-container">
        <div className="table-header">
          <h3 className="table-title">Monthly Financial Summary</h3>
        </div>
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th>Revenue</th>
              <th>Fuel Cost</th>
              <th>Maintenance</th>
              <th>Net Profit</th>
            </tr>
          </thead>
          <tbody>
            {reports.map((report, index) => (
              <tr key={index}>
                <td>{report.month} {report.year}</td>
                <td style={{ color: '#10b981', fontWeight: '600' }}>Rs. {report.revenue.toFixed(2)}</td>
                <td style={{ color: '#f59e0b' }}>Rs. {report.fuelCost.toFixed(2)}</td>
                <td style={{ color: '#8b5cf6' }}>Rs. {report.maintenanceCost.toFixed(2)}</td>
                <td style={{ 
                  color: report.netProfit >= 0 ? '#065f46' : '#991b1b',
                  fontWeight: '600'
                }}>
                  Rs. {report.netProfit.toFixed(2)}
                </td>
              </tr>
            ))}
            {reports.length === 0 && (
              <tr>
                <td colSpan="5" className="text-center">No reports available</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Analytics;
