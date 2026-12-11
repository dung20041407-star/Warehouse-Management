import { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

const AUTH_API = '/api/Auth'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(
    () => localStorage.getItem('token')
  )

  const [username, setUsername] = useState(
    () => localStorage.getItem('username') || ''
  )

  async function register(username, email, password) {
    const response = await fetch(`${AUTH_API}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        username,
        email,
        password
      })
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(({ 'Username already exists.': 'Tên đăng nhập đã tồn tại.', 'Email already exists.': 'Email đã được sử dụng.' })[data.message] || data.message || 'Đăng ký thất bại.')
    }

    return data
  }

  async function login(usernameOrEmail, password) {
    const response = await fetch(`${AUTH_API}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        usernameOrEmail,
        password
      })
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(({ 'Invalid username/email or password.': 'Tên đăng nhập, email hoặc mật khẩu không đúng.', 'This account is inactive.': 'Tài khoản này đã ngừng hoạt động.' })[data.message] || data.message || 'Đăng nhập thất bại.')
    }

    localStorage.setItem('token', data.token)
    localStorage.setItem('username', data.username)

    setToken(data.token)
    setUsername(data.username)
  }

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('username')

    setToken(null)
    setUsername('')
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        username,
        isAuthenticated: !!token,
        login,
        register,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}