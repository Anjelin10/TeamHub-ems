import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link, Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../context/ThemeContext';
import { 
  FiHome, FiBriefcase, FiUsers, FiClock, 
  FiCalendar, FiLayout, FiMenu, FiGrid, FiPower
} from 'react-icons/fi';

const DashboardLayout = () => {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname.startsWith(path) && (path !== '/dashboard' || location.pathname === '/dashboard');
  
  const linkClass = (path) => `flex items-center px-4 py-2.5 my-1 text-sm transition-all duration-200 border-l-4 ${
    isActive(path) 
      ? 'border-blue-600 bg-gray-100 dark:bg-gray-800 text-blue-700 dark:text-blue-400 font-semibold shadow-sm translate-x-1' 
      : 'border-transparent text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white font-medium hover:translate-x-1'
  } ${!sidebarOpen ? 'justify-center px-0' : ''}`;

  return (
    <div className="min-h-screen bg-[#f8f9fa] dark:bg-gray-900 text-gray-900 dark:text-gray-100 flex flex-col font-sans transition-colors duration-200">
      {/* Top Header (OpenProject Blue) */}
      <header className="h-14 bg-[#1a67a3] dark:bg-gray-950 flex items-center px-4 justify-between z-20 shadow-md">
        <div className="flex items-center space-x-4">
          <motion.button 
            whileTap={{ scale: 0.9 }}
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-white hover:bg-[#145385] p-2 rounded transition-colors"
          >
            <FiMenu size={20} />
          </motion.button>
          <div className="flex items-center text-white h-full py-2">
            <img src="/logo.png" alt="TeamHub" className="h-full max-h-10 object-contain bg-white px-2 py-1 rounded shadow-sm" />
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="hidden md:flex items-center bg-[#145385] dark:bg-gray-800 px-3 py-1 rounded text-white text-sm shadow-inner">
            <FiClock className="mr-2" />
            <span>{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
          </div>
          
            <motion.div 
              whileHover={{ scale: 1.05 }}
              className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#1a67a3] font-bold text-sm shadow-sm border border-gray-300"
            >
              {profile?.full_name?.charAt(0) || 'U'}
            </motion.div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <motion.aside 
          animate={{ width: sidebarOpen ? 256 : 64 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col z-10 flex-shrink-0 shadow-sm pt-4"
        >
          
          <nav className="flex-1 overflow-y-auto overflow-x-hidden" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            <Link to="/dashboard" className={linkClass('/dashboard')}>
              <FiHome className={sidebarOpen ? "mr-3" : ""} size={18} />
              {sidebarOpen && <span>Overview</span>}
            </Link>
            
            {/* Admin Links */}
            {profile?.role === 'admin' && (
              <>
                <Link to="/dashboard/projects" className={linkClass('/dashboard/projects')}>
                  <FiLayout className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Projects</span>}
                </Link>
                <Link to="/dashboard/worksheets" className={linkClass('/dashboard/worksheets')}>
                  <FiBriefcase className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Work packages</span>}
                </Link>
                <Link to="/dashboard/employees" className={linkClass('/dashboard/employees')}>
                  <FiUsers className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Members</span>}
                </Link>
                <Link to="/dashboard/attendance" className={linkClass('/dashboard/attendance')}>
                  <FiCalendar className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Time and costs</span>}
                </Link>
              </>
            )}

            {/* TL Links */}
            {profile?.role === 'tl' && (
              <>
                <Link to="/dashboard/projects" className={linkClass('/dashboard/projects')}>
                  <FiLayout className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Team Projects</span>}
                </Link>
                <Link to="/dashboard/worksheets" className={linkClass('/dashboard/worksheets')}>
                  <FiBriefcase className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Work packages</span>}
                </Link>
                <Link to="/dashboard/team" className={linkClass('/dashboard/team')}>
                  <FiUsers className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>My Team</span>}
                </Link>
                <Link to="/dashboard/attendance" className={linkClass('/dashboard/attendance')}>
                  <FiClock className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Time tracking</span>}
                </Link>
              </>
            )}

            {/* Employee Links */}
            {profile?.role === 'employee' && (
              <>
                <Link to="/dashboard/projects" className={linkClass('/dashboard/projects')}>
                  <FiLayout className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Projects</span>}
                </Link>
                <Link to="/dashboard/worksheets" className={linkClass('/dashboard/worksheets')}>
                  <FiBriefcase className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>Work packages</span>}
                </Link>
                <Link to="/dashboard/attendance" className={linkClass('/dashboard/attendance')}>
                  <FiClock className={sidebarOpen ? "mr-3" : ""} size={18} />
                  {sidebarOpen && <span>My time tracking</span>}
                </Link>
              </>
            )}
          </nav>
          <div className={`p-4 border-t border-gray-200 dark:border-gray-800 ${sidebarOpen ? 'block' : 'hidden'}`}>
             <button onClick={handleLogout} className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded font-medium flex items-center transition-colors">
               <FiPower className="mr-2" /> Sign out
             </button>
          </div>
        </motion.aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-auto bg-[#f8f9fa] dark:bg-gray-950 flex flex-col relative transition-colors duration-200" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          <div className="flex-1 p-6 md:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="h-full"
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
