import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  async function handleSubmit(event) {
    event.preventDefault(); setError(''); setLoading(true)
    try { await login(usernameOrEmail, password); navigate('/') }
    catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }
  return <div className="auth-screen">
    <div className="auth-visual"><div className="auth-logo"><i className="bi bi-box-seam-fill" />WARE<span>FLOW</span></div><div className="auth-copy"><div className="auth-illustration"><i className="bi bi-buildings" /></div><h1>Quản lý kho<br />gọn gàng hơn mỗi ngày.</h1><p>Hàng hóa, đối tác và mọi lượt nhập xuất đều nằm trong một không gian làm việc trực quan.</p></div><div className="auth-foot">© WareFlow · Hệ thống quản lý kho hàng</div></div>
    <div className="auth-form-wrap"><div className="auth-card"><span className="section-kicker">CHÀO MỪNG TRỞ LẠI</span><h2>Đăng nhập</h2><p className="auth-subtitle">Đăng nhập để tiếp tục quản lý kho hàng của bạn.</p>{error && <div className="alert alert-danger" role="alert">{error}</div>}<form onSubmit={handleSubmit}><div className="mb-3"><label className="form-label" htmlFor="login-name">Tên đăng nhập hoặc email</label><input id="login-name" className="form-control" autoComplete="username" value={usernameOrEmail} onChange={event => setUsernameOrEmail(event.target.value)} required placeholder="Nhập tên đăng nhập hoặc email" /></div><div className="mb-4"><label className="form-label" htmlFor="login-password">Mật khẩu</label><input id="login-password" type="password" className="form-control" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required placeholder="Nhập mật khẩu" /></div><button className="btn btn-primary w-100" disabled={loading}>{loading ? 'Đang đăng nhập...' : 'Đăng nhập'} <i className="bi bi-arrow-right ms-2" /></button></form><p className="auth-switch">Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link></p></div></div>
  </div>
}
export default Login
