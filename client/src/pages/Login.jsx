import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMail, FiLock, FiArrowRight, FiUser, FiBriefcase, FiMapPin, FiUsers, FiEye, FiEyeOff, FiHash } from 'react-icons/fi';
import { supabase } from '../services/supabase';

const Login = () => {
  const { login, signup, logout } = useAuth();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState('login'); // 'login', 'register-employee', 'register-company'
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    companyName: '',
    companyAddress: '',
    companyType: 'Tech',
    employeeCount: '',
    emp_code: '',
    role: 'employee'
  });

  const [companyNotFound, setCompanyNotFound] = useState(false);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const generateEmail = () => {
    if (viewMode === 'register-company') {
      if (!formData.companyName) return '';
      return `${formData.companyName.toLowerCase().replace(/[^a-z0-9]/g, '')}@admin.com`;
    }
    if (viewMode === 'register-employee') {
      if (!formData.fullName || !formData.companyName) return '';
      const namePart = formData.fullName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const compPart = formData.companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const rolePart = formData.role === 'tl' ? 'tl' : 'emp';
      return `${namePart}.${rolePart}@${compPart}.com`;
    }
    return formData.email;
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await login(formData.email, formData.password);
      navigate('/dashboard');
    } catch (err) {
      if (err.message.toLowerCase().includes("invalid login credentials")) {
        setError("Invalid user name or password.");
      } else {
        setError(err.message);
      }
    }
  };

  const handleEmployeeRegister = async (e) => {
    e.preventDefault();
    setError(null);
    setCompanyNotFound(false);
    
    try {
      const { data: companyData, error: companyError } = await supabase
        .from('companies')
        .select('id')
        .ilike('name', formData.companyName)
        .maybeSingle();

      if (!companyData) {
        setCompanyNotFound(true);
        return;
      }

      const generatedEmail = generateEmail();
      const { data: authData, error: authError } = await signup(generatedEmail, formData.password, { full_name: formData.fullName });
      if (authError) throw authError;

      if (authData?.user) {
        await supabase.from('profiles').insert([{
           id: authData.user.id,
           email: generatedEmail,
           full_name: formData.fullName,
           role: formData.role,
           company_id: companyData.id
        }]);
        
        await supabase.from('employees').insert([{
           profile_id: authData.user.id,
           employee_code: formData.emp_code
        }]);

        await logout(); // Ensure they are logged out so they must log in manually
        setSuccess('Registration successful! Please sign in with: ' + generatedEmail);
        setViewMode('login');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCompanyRegister = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const { data: companyData, error: companyError } = await supabase
        .from('companies')
        .insert([{
          name: formData.companyName,
          address: formData.companyAddress,
          company_type: formData.companyType,
          employee_count: parseInt(formData.employeeCount) || 1
        }])
        .select()
        .single();

      if (companyError) {
        if (companyError.code === '23505') {
          throw new Error(`Company already exists! Please login with ${generateEmail()} or register as an employee.`);
        }
        throw companyError;
      }

      const adminEmail = generateEmail();
      const { data: authData, error: authError } = await signup(adminEmail, formData.password, { full_name: `${formData.companyName} Admin` });
      if (authError) throw authError;

      if (authData?.user) {
         await supabase.from('profiles').insert([{
            id: authData.user.id,
            email: adminEmail,
            full_name: `${formData.companyName} Admin`,
            role: 'admin',
            company_id: companyData.id
         }]);
         await logout();
         setSuccess('Company registered! Your admin login is: ' + adminEmail);
         setViewMode('login');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const renderInput = (icon, name, placeholder, type = "text") => {
    const isPassword = type === 'password';
    return (
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          {icon}
        </div>
        <input 
          type={isPassword && showPassword ? 'text' : type} 
          name={name} 
          required 
          placeholder={placeholder} 
          value={formData[name]}
          onChange={handleChange}
          className="w-full pl-10 pr-10 py-3 bg-gray-950/50 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all outline-none"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-300"
          >
            {showPassword ? <FiEyeOff /> : <FiEye />}
          </button>
        )}
      </div>
    );
  };

  const renderGeneratedEmail = () => (
    <div className="relative">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <FiMail className="text-gray-500" />
      </div>
      <input 
        type="text"
        disabled
        value={generateEmail() || 'Email will be generated automatically'}
        className="w-full pl-10 pr-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-gray-400 cursor-not-allowed outline-none font-mono text-sm"
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4 overflow-hidden relative">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div 
          animate={{ scale: [1, 1.2, 1], rotate: [0, 90, 0] }} 
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-blue-900/20 blur-[120px]"
        />
        <motion.div 
          animate={{ scale: [1, 1.5, 1], rotate: [0, -90, 0] }} 
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-[20%] -right-[10%] w-[60%] h-[60%] rounded-full bg-indigo-900/20 blur-[150px]"
        />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md bg-gray-900/60 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl overflow-hidden z-10 relative"
      >
        <div className="p-8">
          <div className="text-center mb-8">
            <motion.img 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", bounce: 0.5 }}
              src="/logo.png" 
              alt="TeamHub Logo" 
              className="h-24 mx-auto mb-2 object-contain bg-white rounded-xl p-2 shadow-lg shadow-blue-900/20"
            />
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-red-900/30 border border-red-800 text-red-300 p-3 rounded-lg text-sm mb-6 text-center"
            >
              {error}
            </motion.div>
          )}

          {success && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-green-900/30 border border-green-800 text-green-300 p-3 rounded-lg text-sm mb-6 text-center font-medium"
            >
              {success}
            </motion.div>
          )}

          {viewMode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <AnimatePresence mode="popLayout"></AnimatePresence>
              {renderInput(<FiMail className="text-gray-500" />, 'email', 'Login ID', 'text')}
              {renderInput(<FiLock className="text-gray-500" />, 'password', 'Password', 'password')}

              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit" 
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium shadow-lg shadow-blue-900/50 flex items-center justify-center group transition-colors mt-2"
              >
                Sign In
                <FiArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" />
              </motion.button>
              
              <div className="flex flex-col space-y-2 mt-4 text-center">
                <button type="button" onClick={() => setViewMode('register-employee')} className="text-sm text-blue-400 hover:text-blue-300 transition-colors">Register as Employee</button>
                <button type="button" onClick={() => setViewMode('register-company')} className="text-sm text-blue-400 hover:text-blue-300 transition-colors">Register Company</button>
              </div>
            </form>
          )}

          {viewMode === 'register-employee' && (
            <form onSubmit={handleEmployeeRegister} className="space-y-4">
              {renderInput(<FiBriefcase className="text-gray-500" />, 'companyName', 'Company Name')}
              {renderInput(<FiUser className="text-gray-500" />, 'fullName', 'Full Name')}
              {renderInput(<FiHash className="text-gray-500" />, 'emp_code', 'Employee Code')}
              
              <div className="flex space-x-6 pt-1 pb-1 justify-center">
                <label className="flex items-center space-x-2 text-gray-300 text-sm cursor-pointer">
                  <input type="radio" name="role" value="employee" checked={formData.role === 'employee'} onChange={handleChange} className="text-blue-600 focus:ring-blue-500 bg-gray-950/50 border-gray-700 w-4 h-4" />
                  <span>Employee</span>
                </label>
                <label className="flex items-center space-x-2 text-gray-300 text-sm cursor-pointer">
                  <input type="radio" name="role" value="tl" checked={formData.role === 'tl'} onChange={handleChange} className="text-blue-600 focus:ring-blue-500 bg-gray-950/50 border-gray-700 w-4 h-4" />
                  <span>Team Lead</span>
                </label>
              </div>

              {renderGeneratedEmail()}
              {renderInput(<FiLock className="text-gray-500" />, 'password', 'Password', 'password')}

              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit" 
                className="w-full py-3 bg-green-600 hover:bg-green-500 text-white rounded-xl font-medium shadow-lg shadow-green-900/50 flex items-center justify-center group transition-colors mt-2"
              >
                Register Employee
                <FiArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" />
              </motion.button>
              
              <div className="mt-4 text-center">
                <button type="button" onClick={() => setViewMode('login')} className="text-sm text-gray-400 hover:text-white transition-colors">Back to Login</button>
              </div>
            </form>
          )}

          {viewMode === 'register-company' && (
            <form onSubmit={handleCompanyRegister} className="space-y-4">
              {renderInput(<FiBriefcase className="text-gray-500" />, 'companyName', 'Company Name')}
              {renderInput(<FiMapPin className="text-gray-500" />, 'companyAddress', 'Company Address')}
              
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <FiBriefcase className="text-gray-500" />
                </div>
                <select 
                  name="companyType" required value={formData.companyType} onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 bg-gray-950/50 border border-gray-700 rounded-xl text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                >
                  <option value="B2B">B2B</option>
                  <option value="Tech">Tech</option>
                  <option value="Design">Design</option>
                  <option value="BPO">BPO</option>
                  <option value="Finance">Finance</option>
                </select>
              </div>

              {renderInput(<FiUsers className="text-gray-500" />, 'employeeCount', 'Count of Employees', 'number')}
              
              {renderGeneratedEmail()}
              {renderInput(<FiLock className="text-gray-500" />, 'password', 'Admin Password', 'password')}

              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit" 
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-indigo-900/50 flex items-center justify-center group transition-colors mt-2"
              >
                Register Company
                <FiArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" />
              </motion.button>
              
              <div className="mt-4 text-center">
                <button type="button" onClick={() => setViewMode('login')} className="text-sm text-gray-400 hover:text-white transition-colors">Back to Login</button>
              </div>
            </form>
          )}
          
          <div className="mt-6 text-center">
            <span className="text-sm text-gray-500">Secure access for authorized personnel only.</span>
          </div>
        </div>

        {companyNotFound && (
          <div className="absolute inset-0 bg-gray-900/95 z-50 flex flex-col items-center justify-center p-6 text-center">
             <div className="text-red-400 mb-4 bg-red-900/20 p-4 rounded-full">
               <FiBriefcase size={32} />
             </div>
             <h3 className="text-lg font-bold text-white mb-2">Company Not Found</h3>
             <p className="text-gray-400 text-sm mb-6">Your company is not linked with TEAMHUB. Please register your company first.</p>
             <div className="flex space-x-3 w-full">
               <button onClick={() => { setCompanyNotFound(false); setViewMode('register-company'); }} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-lg font-medium transition-colors">
                 Register Company
               </button>
               <button onClick={() => setCompanyNotFound(false)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 py-2.5 rounded-lg font-medium transition-colors">
                 Cancel
               </button>
             </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default Login;
