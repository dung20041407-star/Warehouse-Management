import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate
} from 'react-router-dom'

import Products from './pages/Products'
import Suppliers from './pages/Suppliers'
import Imports from './pages/Imports'
import Exports from './pages/Exports'
import Inventory from './pages/Inventory'
import Login from './pages/Login'
import Register from './pages/Register'

import { AuthProvider, useAuth } from './context/AuthContext'

import './App.css'

function Dashboard() {
  return (
    <div>
      <h4>Welcome to Warehouse Management</h4>
      <p className="text-secondary">
        Manage your products, suppliers, imports and exports.
      </p>
    </div>
  )
}

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return children
}

function AppLayout() {
  const { username, logout } = useAuth()

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <i className="bi bi-box-seam"></i>
          <span>Warehouse</span>
        </div>

        <nav className="sidebar-menu">
          <NavLink to="/" end className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}>
            <i className="bi bi-grid"></i>
            <span>Dashboard</span>
          </NavLink>

          <NavLink to="/products" className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}>
            <i className="bi bi-box"></i>
            <span>Products</span>
          </NavLink>

          <NavLink to="/suppliers" className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}>
            <i className="bi bi-truck"></i>
            <span>Suppliers</span>
          </NavLink>

          <NavLink to="/imports" className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}>
            <i className="bi bi-box-arrow-in-down"></i>
            <span>Import</span>
          </NavLink>

          <NavLink to="/exports" className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}>
            <i className="bi bi-box-arrow-up"></i>
            <span>Export</span>
          </NavLink>

          <NavLink to="/inventory" className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}>
            <i className="bi bi-clipboard-data"></i>
            <span>Inventory</span>
          </NavLink>
        </nav>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <h5>Warehouse Management System</h5>

          <div className="topbar-user">
            <i className="bi bi-person-circle"></i>
            <span>{username}</span>

            <button
              className="btn btn-outline-danger btn-sm ms-3"
              onClick={logout}
            >
              Logout
            </button>
          </div>
        </header>

        <section className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/products" element={<Products />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/imports" element={<Imports />} />
            <Route path="/exports" element={<Exports />} />
            <Route path="/inventory" element={<Inventory />} />
          </Routes>
        </section>
      </main>
    </div>
  )
}

function AppRoutes() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      <Route
        path="/login"
        element={
          isAuthenticated
            ? <Navigate to="/" replace />
            : <Login />
        }
      />

      <Route
        path="/register"
        element={
          isAuthenticated
            ? <Navigate to="/" replace />
            : <Register />
        }
      />

      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App