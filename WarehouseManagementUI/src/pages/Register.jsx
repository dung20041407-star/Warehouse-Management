import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  async function handleSubmit(event) {
    event.preventDefault(); setError(''); setLoading(true)
    try { await register(username, email, password); navigate('/login') }
    catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }
  return <div className="auth-screen">
    <div className="auth-visual"><div className="auth-logo"><i className="bi bi-box-seam-fill" />WARE<span>FLOW</span></div><div className="auth-copy"><div className="auth-illustration"><i className="bi bi-boxes" /></div><h1>Bắt đầu tổ chức<br />kho hàng của bạn.</h1><p>Tạo tài khoản để quản lý sản phẩm, nhà cung cấp và các hoạt động nhập xuất.</p></div><div className="auth-foot">© WareFlow · Hệ thống quản lý kho hàng</div></div>
    <div className="auth-form-wrap"><div className="auth-card"><span className="section-kicker">BẮT ĐẦU VỚI WAREFLOW</span><h2>Tạo tài khoản</h2><p className="auth-subtitle">Điền thông tin để bắt đầu sử dụng hệ thống.</p>{error && <div className="alert alert-danger" role="alert">{error}</div>}<form onSubmit={handleSubmit}><div className="mb-3"><label className="form-label" htmlFor="register-name">Tên đăng nhập</label><input id="register-name" className="form-control" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} minLength={3} maxLength={50} required placeholder="Từ 3 đến 50 ký tự" /></div><div className="mb-3"><label className="form-label" htmlFor="register-email">Email</label><input id="register-email" type="email" className="form-control" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={100} required placeholder="ten@vidu.com" /></div><div className="mb-4"><label className="form-label" htmlFor="register-password">Mật khẩu</label><input id="register-password" type="password" className="form-control" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength={8} required placeholder="Ít nhất 8 ký tự" /></div><button className="btn btn-primary w-100" disabled={loading}>{loading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'} <i className="bi bi-arrow-right ms-2" /></button></form><p className="auth-switch">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p></div></div>
  </div>
}
export default Register
