import React, { useState, useEffect } from 'react';
// Import your API client
import { api } from './services/api';

// Import all your components
import Quantities from './components/Quantities';
import Products from './components/Products';
import Partners from './components/Partners';
import Locations from './components/Locations';
import Dashboard from './components/Dashboard';
import SalesOrders from './components/SalesOrders';
import PurchaseOrders from './components/PurchaseOrders';
import StockTransfers from './components/StockTransfers';

// ... import other components
import Login from './components/Login'; 

function App() {
  // 1. Initial view: Check if the user is already authenticated
  // Use a state to manage the logged-in status
  const [isLoggedIn, setIsLoggedIn] = useState(api.isAuthenticated());
  
  // 2. State for the current view, defaulting to 'quantities' (or a dashboard)
  const [view, setView] = useState('quantities');
  
  // 3. Callback function to update state on successful login
  const handleLoginSuccess = () => {
    setIsLoggedIn(true);
    // Automatically switch to the default view upon successful login
    setView('quantities'); 
  };
  
  // 4. Function for logout
  const handleLogout = async () => {
    try {
      await api.logout(); // Clears token/user from localStorage
    } finally {
      setIsLoggedIn(false);
      setView('login'); // Redirect to login view
    }
  };

  // 5. Map views, including the new components (you must create these!)
  const views = {
    login: () => <Login onLoginSuccess={handleLoginSuccess} />, // Pass the callback
    quantities: Quantities,
    products: Products,
    partners: Partners,
    locations: Locations,
    dashboard: Dashboard,
    salesOrders: SalesOrders,
    purchaseOrders: PurchaseOrders,
    stockTransfers: StockTransfers,
  };
  
  // 6. Determine which component to render
  let CurrentView;
  
  if (!isLoggedIn) {
    // FORCE the login view if not logged in
    CurrentView = views['login'];
  } else {
    // Render the selected view if logged in, falling back to quantities if view doesn't exist
    CurrentView = views[view] || views['quantities']; 
  }

  return (
    <div className="p-5 ">
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl font-bold">Odoo Toolbox</h1>
        
        {/* Navigation is only shown if logged in */}
        {isLoggedIn ? (
          <div className="flex flex-wrap gap-2 mt-2 md:mt-0">
            {/* Map over relevant view keys to create buttons */}
            {Object.keys(views)
              .filter(v => v !== 'login') // Exclude the login view button
              .map(v => (
                <button
                  key={v}
                  className={`px-4 py-2 rounded-md font-medium ${
                    view === v ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                  }`}
                  onClick={() => setView(v)}
                >
                  {/* Capitalize first letter for button text */}
                  {v.charAt(0).toUpperCase() + v.slice(1).replace(/([A-Z])/g, ' $1').trim()}
                </button>
              ))}
              
            {/* Logout Button */}
            <button
              className="px-4 py-2 rounded-md font-medium bg-red-600 text-white hover:bg-red-700"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        ) : null} {/* Don't show navigation bar if not logged in */}
      </div>
      
      {/* Render the current view */}
      <CurrentView /> 
    </div>
  );
}

export default App;