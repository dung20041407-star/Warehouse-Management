import { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

const AUTH_API = 'https://localhost:7170/api/Auth'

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
      throw new Error(data.message || 'Registration failed.')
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
      throw new Error(data.message || 'Login failed.')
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