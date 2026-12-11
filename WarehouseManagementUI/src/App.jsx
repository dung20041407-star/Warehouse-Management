import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Link, Navigate, useLocation } from 'react-router-dom'
import Products from './pages/Products'
import Suppliers from './pages/Suppliers'
import Imports from './pages/Imports'
import Exports from './pages/Exports'
import Inventory from './pages/Inventory'
import Login from './pages/Login'
import Register from './pages/Register'
import { AuthProvider, useAuth } from './context/AuthContext'
import { apiFetch } from './services/api'
import './App.css'

const menu = [
  ['/', 'Tổng quan', 'bi-grid-1x2-fill'],
  ['/products', 'Sản phẩm', 'bi-box-seam'],
  ['/suppliers', 'Nhà cung cấp', 'bi-people'],
  ['/imports', 'Nhập kho', 'bi-box-arrow-in-down'],
  ['/exports', 'Xuất kho', 'bi-box-arrow-up'],
  ['/inventory', 'Tồn kho', 'bi-bar-chart-steps'],
]
const number = new Intl.NumberFormat('vi-VN')

function Dashboard() {
  const { username } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const responses = await Promise.all(['/api/Products', '/api/Suppliers', '/api/Inventory'].map(url => apiFetch(url)))
        if (responses.some(response => !response.ok)) throw new Error('Không thể tải dữ liệu. Vui lòng thử lại.')
        const [products, suppliers, inventory] = await Promise.all(responses.map(response => response.json()))
        if (!cancelled) { setData({ products, suppliers, inventory }); setError('') }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Không thể tải dữ liệu.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [refresh])

  const reload = () => { setLoading(true); setRefresh(value => value + 1) }
  const stock = data?.inventory.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) || 0
  const cards = [
    { label: 'Tổng sản phẩm', value: data?.products.length, icon: 'bi-box-seam', color: 'purple', to: '/products', hint: 'Trong danh mục' },
    { label: 'Số lượng tồn kho', value: stock, icon: 'bi-stack', color: 'orange', to: '/inventory', hint: 'Tất cả mặt hàng' },
    { label: 'Nhà cung cấp', value: data?.suppliers.length, icon: 'bi-people', color: 'cyan', to: '/suppliers', hint: 'Trong danh sách' },
    { label: 'Mặt hàng có tồn', value: data?.inventory.filter(item => Number(item.quantity) > 0).length, icon: 'bi-bag-check', color: 'green', to: '/inventory', hint: 'Số lượng lớn hơn 0' },
  ]
  const productsById = new Map(data?.products.map(product => [product.productId, product]) || [])
  const topStock = [...(data?.inventory || [])].sort((a, b) => Number(b.quantity) - Number(a.quantity)).slice(0, 5)
  const maxStock = Math.max(1, ...topStock.map(item => Number(item.quantity) || 0))
  const categoryCounts = (data?.products || []).reduce((result, product) => {
    const category = product.category?.trim() || 'Chưa phân loại'
    result[category] = (result[category] || 0) + 1
    return result
  }, {})
  const categories = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])
  const leadingCategories = categories.slice(0, 3)
  if (categories.length > 3) leadingCategories.push(['Khác', categories.slice(3).reduce((sum, entry) => sum + entry[1], 0)])
  const palette = ['#7164ea', '#ffad6b', '#4fc9c6', '#cbd4e7']
  const chartColors = leadingCategories.reduce((result, [, count], index) => {
    const end = result.position + count / (data?.products.length || 1) * 100
    return {
      position: end,
      stops: [...result.stops, `${palette[index]} ${result.position}% ${end}%`],
    }
  }, { position: 0, stops: [] }).stops.join(', ')
  const today = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

  return <div className="dashboard commerce-dashboard">
    <div className="dashboard-intro"><div><span className="section-kicker">BẢNG ĐIỀU KHIỂN</span><h1>Tổng quan kho hàng</h1><p>Xin chào {username || 'bạn'}, đây là thông tin kho của bạn hôm nay.</p></div><div className="dashboard-date"><i className="bi bi-calendar3" /> {today}</div></div>
    <div className="commerce-hero"><div className="hero-content"><span className="hero-tag"><i className="bi bi-stars" /> KHÔNG GIAN LÀM VIỆC CỦA BẠN</span><h2>Quản lý kho hiệu quả,<br /><em>mọi thứ trong tầm tay.</em></h2><p>Theo dõi hàng hóa, cập nhật danh mục và xử lý nhập xuất trong một quy trình rõ ràng.</p><div className="hero-actions"><Link to="/imports" className="hero-primary"><i className="bi bi-plus-lg" /> Tạo phiếu nhập <i className="bi bi-arrow-up-right" /></Link><Link to="/exports" className="hero-secondary">Tạo phiếu xuất <i className="bi bi-arrow-right" /></Link></div></div><div className="hero-display" aria-hidden="true"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-warehouse"><div className="roof"/><div className="warehouse-face"><i className="bi bi-box-seam-fill"/><span>WAREFLOW</span></div><div className="warehouse-door"><span/><span/><span/></div></div><div className="floating-package package-a"><i className="bi bi-box-seam"/></div><div className="floating-package package-b"><i className="bi bi-truck"/></div></div></div>
    <div className="section-heading"><div><span className="section-kicker">HIỆU SUẤT KHO HÀNG</span><h2>Số liệu tổng hợp</h2></div><button className="refresh-button" onClick={reload} disabled={loading}><i className="bi bi-arrow-clockwise" /> Làm mới</button></div>
    {error && <div className="alert alert-danger" role="alert">{error} <button className="btn btn-sm btn-outline-danger ms-2" onClick={reload}>Thử lại</button></div>}
    <div className="commerce-stats">{cards.map(card => <Link to={card.to} className={`commerce-stat stat-${card.color}`} key={card.label}><div className="commerce-stat-top"><span className="commerce-stat-icon"><i className={`bi ${card.icon}`}/></span><i className="bi bi-arrow-up-right"/></div><span className="commerce-stat-label">{card.label}</span><strong>{loading || !data ? '—' : number.format(card.value)}</strong><span className="commerce-stat-hint"><span className="mini-dot"/>{card.hint}</span></Link>)}</div>
    <div className="commerce-panels"><section className="commerce-panel stock-panel"><div className="panel-heading"><div><span className="section-kicker">HÀNG HÓA TRONG KHO</span><h2>Sản phẩm tồn nhiều nhất</h2></div><Link to="/inventory">Xem tồn kho <i className="bi bi-arrow-up-right"/></Link></div>{loading ? <p className="panel-empty">Đang tải dữ liệu...</p> : !topStock.length ? <p className="panel-empty">Chưa có hàng tồn kho để hiển thị.</p> : <div className="stock-bars">{topStock.map((item, index) => {const product = productsById.get(item.productId);return <div className="stock-row" key={item.productId}><span className="stock-rank">{String(index + 1).padStart(2, '0')}</span><div className="stock-detail"><div className="stock-description"><strong title={product?.productName}>{product?.productName || `Sản phẩm #${item.productId}`}</strong><span>{number.format(Number(item.quantity) || 0)} {product?.unit || ''}</span></div><div className="stock-track"><div style={{width:`${Math.max(3,(Number(item.quantity)||0)/maxStock*100)}%`}}/></div></div></div>})}</div>}</section><section className="commerce-panel category-panel"><div className="panel-heading"><div><span className="section-kicker">DANH MỤC SẢN PHẨM</span><h2>Cơ cấu danh mục</h2></div><Link to="/products">Xem tất cả <i className="bi bi-arrow-up-right"/></Link></div>{loading ? <p className="panel-empty">Đang tải dữ liệu...</p> : !data?.products.length ? <p className="panel-empty">Chưa có sản phẩm để phân loại.</p> : <div className="category-content"><div className="category-donut" style={{background:`conic-gradient(${chartColors})`}}><div><strong>{number.format(data.products.length)}</strong><span>Sản phẩm</span></div></div><div className="category-legend">{leadingCategories.map(([label,count],index)=><div key={label}><span className="legend-dot" style={{background:palette[index]}}/><span title={label}>{label}</span><strong>{number.format(count)}</strong></div>)}</div></div>}</section></div>
    <div className="commerce-bottom"><section className="commerce-panel recent-panel"><div className="panel-heading"><div><span className="section-kicker">DANH MỤC</span><h2>Sản phẩm gần đây</h2></div><Link to="/products">Xem tất cả <i className="bi bi-arrow-up-right"/></Link></div>{loading ? <p className="panel-empty">Đang tải sản phẩm...</p> : !data?.products.length ? <p className="panel-empty">Chưa có sản phẩm để hiển thị.</p> : <div className="recent-list">{data.products.slice(-4).reverse().map((product,index)=><div className="commerce-recent" key={product.productId}><span className={`recent-thumbnail thumb-${index%4}`}><i className="bi bi-box-seam"/></span><div><strong>{product.productName}</strong><small>{product.productCode} · {product.category || 'Chưa phân loại'}</small></div><span className={product.status === 'Active' ? 'status-active' : 'status-inactive'}>{product.status === 'Active' ? 'Hoạt động' : 'Ngừng hoạt động'}</span></div>)}</div>}</section><section className="commerce-panel shortcuts-panel"><div className="panel-heading"><div><span className="section-kicker">TRUY CẬP NHANH</span><h2>Tiếp tục công việc</h2></div></div><div className="commerce-shortcuts"><Link to="/products"><span className="shortcut-icon"><i className="bi bi-bag-plus"/></span><strong>Thêm sản phẩm</strong><small>Cập nhật danh mục hàng hóa</small><i className="bi bi-arrow-up-right"/></Link><Link to="/suppliers"><span className="shortcut-icon"><i className="bi bi-person-plus"/></span><strong>Nhà cung cấp</strong><small>Quản lý đối tác của bạn</small><i className="bi bi-arrow-up-right"/></Link><Link to="/inventory"><span className="shortcut-icon"><i className="bi bi-clipboard-data"/></span><strong>Kiểm tra tồn kho</strong><small>Xem số lượng hiện tại</small><i className="bi bi-arrow-up-right"/></Link></div></section></div>
  </div>
}
function ProtectedRoute({ children }) { return useAuth().isAuthenticated ? children : <Navigate to="/login" replace /> }
function AppLayout() {
  const { username, logout } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const page = menu.find(([path]) => path === location.pathname)?.[1] || 'Quản lý kho'
  return <div className="app">
    {menuOpen && <button className="sidebar-backdrop" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}><Link to="/" className="sidebar-brand" onClick={() => setMenuOpen(false)}><span className="brand-mark"><i className="bi bi-box-seam-fill" /></span><span className="brand-name">WARE<span>FLOW</span><small>QUẢN LÝ KHO HÀNG</small></span></Link><div className="sidebar-caption">KHÔNG GIAN LÀM VIỆC</div><nav className="sidebar-menu" aria-label="Điều hướng chính">{menu.map(([to, label, icon]) => <NavLink to={to} end={to === '/'} key={to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `menu-item ${isActive ? 'active' : ''}`}><i className={`bi ${icon}`} /><span>{label}</span><i className="bi bi-chevron-right menu-chevron" /></NavLink>)}</nav><div className="sidebar-bottom"><div className="sidebar-note"><i className="bi bi-stars" /><strong>Kho hàng trong tầm tay</strong><span>Mọi dữ liệu bạn cần, ở đúng nơi bạn tìm.</span></div><span className="sidebar-version">WareFlow · Workspace</span></div></aside>
    <main className="main-content"><header className="topbar"><div className="topbar-title"><button className="menu-toggle" type="button" onClick={() => setMenuOpen(value => !value)} aria-label="Mở menu" aria-expanded={menuOpen}><i className="bi bi-list" /></button><span className="topbar-breadcrumb">Không gian làm việc <i className="bi bi-chevron-right" /> <strong>{page}</strong></span></div><div className="topbar-user"><span className="topbar-avatar">{(username || 'U').slice(0, 1).toUpperCase()}</span><span className="user-name">{username}</span><button className="logout-button" type="button" onClick={logout}><i className="bi bi-box-arrow-right" /><span>Đăng xuất</span></button></div></header><section className="page-content"><Routes><Route path="/" element={<Dashboard />} /><Route path="/products" element={<Products />} /><Route path="/suppliers" element={<Suppliers />} /><Route path="/imports" element={<Imports />} /><Route path="/exports" element={<Exports />} /><Route path="/inventory" element={<Inventory />} /></Routes></section></main>
  </div>
}
function AppRoutes() { const { isAuthenticated } = useAuth(); return <Routes><Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} /><Route path="/register" element={isAuthenticated ? <Navigate to="/" replace /> : <Register />} /><Route path="/*" element={<ProtectedRoute><AppLayout /></ProtectedRoute>} /></Routes> }
function App() { return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter> }
export default App
