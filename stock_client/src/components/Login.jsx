// LoginPage.js
import React, { useState } from 'react';
import { api } from '../services/api'; // Adjust path as necessary

/**
 * Renders the Login Page, handles user authentication.
 * It uses a callback prop to inform the parent (App.jsx) upon success.
 * * @param {object} props
 * @param {function} props.onLoginSuccess - Callback to switch the view in App.jsx
 */
function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [database, setDatabase] = useState(''); // Optional, based on your backend
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // *** NOTE: The 'useNavigate' import and usage are removed to prevent the error ***

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      // 1. Call the API login method
      const user = await api.login(username, password, database);
      
      // 2. Login successful: Call the parent's callback
      console.log('Login successful for user:', user);
      if (onLoginSuccess) {
        onLoginSuccess();
      }
      // No need to redirect via useNavigate; the parent state update handles the view switch.

    } catch (err) {
      // 3. Handle login failure
      const errorMessage = err.message || 'An unexpected error occurred during login.';
      setError(errorMessage);
      console.error('Login Error:', err);
    } finally {
      setIsLoading(false);
    }
  };
  
  // NOTE: The check for api.isAuthenticated() and redirect is also removed, 
  // as the App.jsx parent component handles the initial authentication check before rendering this view.

  return (
    <div style={styles.container}>
      <h2>User Login</h2>
      <form onSubmit={handleSubmit} style={styles.form}>
        
        {/* Username/Email Input */}
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username or Email"
          required
          disabled={isLoading}
          style={styles.input}
        />
        
        {/* Password Input */}
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
          disabled={isLoading}
          style={styles.input}
        />

        {/* Database Input (Optional based on server configuration) */}
        <input
          type="text"
          value={database}
          onChange={(e) => setDatabase(e.target.value)}
          placeholder="Database (Optional)"
          disabled={isLoading}
          style={styles.input}
        />
        
        {/* Error Message */}
        {error && (
          <p style={styles.error}>{error}</p>
        )}
        
        {/* Submit Button */}
        <button type="submit" disabled={isLoading} style={styles.button}>
          {isLoading ? 'Logging In...' : 'Login'}
        </button>
      </form>
    </div>
  );
}

export default LoginPage;

// Simple inline styles for presentation (keep these outside the component function)
const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    fontFamily: 'Arial, sans-serif',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    width: '300px',
    padding: '20px',
    border: '1px solid #ccc',
    borderRadius: '5px',
    boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
  },
  input: {
    padding: '10px',
    marginBottom: '15px',
    border: '1px solid #ddd',
    borderRadius: '3px',
    fontSize: '16px',
  },
  button: {
    padding: '10px',
    backgroundColor: '#007bff',
    color: 'white',
    border: 'none',
    borderRadius: '3px',
    cursor: 'pointer',
    fontSize: '16px',
  },
  error: {
    color: 'red',
    marginBottom: '10px',
    textAlign: 'center',
  },
};