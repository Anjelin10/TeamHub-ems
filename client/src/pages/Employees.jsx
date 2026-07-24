import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import Button from '../components/Button';
import Modal from '../components/Modal';
import { FiUsers, FiMail, FiCheckCircle, FiXCircle, FiUserPlus } from 'react-icons/fi';

const Employees = () => {
  const { profile } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teamLeads, setTeamLeads] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedEmpForAssign, setSelectedEmpForAssign] = useState(null);
  const [selectedTlForAssign, setSelectedTlForAssign] = useState('');
  const [presentUsers, setPresentUsers] = useState(new Set());
  const [addFormData, setAddFormData] = useState({ fullName: '', role: 'employee' });

  useEffect(() => {
    fetchData();
  }, [profile]);

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch all TLs for the dropdown
    const { data: tlData } = await supabase.from('profiles').select('id, full_name').eq('role', 'tl');
    if (tlData) setTeamLeads(tlData);

    let query = supabase
      .from('profiles')
      .select('*, tl:profiles!tl_id(full_name)')
      .neq('id', profile.id)
      .order('created_at', { ascending: false });

    if (profile?.role === 'tl') {
      query = query.eq('tl_id', profile.id); // TL sees only their team
    }

    const { data, error } = await query;
    if (!error && data) {
      setEmployees(data);
    }

    // Fetch today's attendance to see who is present
    const today = new Date().toISOString().split('T')[0];
    const { data: attData } = await supabase.from('attendance').select('user_id').eq('date', today);
    if (attData) {
      setPresentUsers(new Set(attData.map(a => a.user_id)));
    }
    
    setLoading(false);
  };

  const handleAssignTL = async (e) => {
    e.preventDefault();
    if (!selectedEmpForAssign) return;
    const { error } = await supabase.from('profiles').update({ tl_id: selectedTlForAssign || null }).eq('id', selectedEmpForAssign.id);
    if (!error) {
      setIsAssignModalOpen(false);
      fetchData();
    }
  };

  const openAssignModal = (emp) => {
    setSelectedEmpForAssign(emp);
    setSelectedTlForAssign(emp.tl_id || '');
    setIsAssignModalOpen(true);
  };

  const handleToggleActive = async (empId, currentStatus) => {
    const { error } = await supabase.from('profiles').update({ is_active: !currentStatus }).eq('id', empId);
    if (!error) fetchData();
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    alert("Important: Creating fully authenticated users directly from the Admin frontend is restricted by Supabase for security reasons (it logs the admin out). In a production environment, this form would trigger a secure Edge Function to create the user without affecting your admin session. For now, this is a UI mockup of the requested functionality.");
    setIsAddModalOpen(false);
  };

  const generateAddEmail = () => {
    if (!addFormData.fullName || !profile?.company?.name) return '';
    const namePart = addFormData.fullName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const compPart = profile.company.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const rolePart = addFormData.role === 'tl' ? 'tl' : 'emp';
    return `${namePart}.${rolePart}@${compPart}.com`;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center pb-4 border-b border-gray-200 dark:border-gray-800">
        <div>
          <h2 className="text-2xl font-normal text-gray-800 dark:text-gray-100 mb-1">{profile?.role === 'tl' ? 'My Team' : 'Manage Employees'}</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm">View and manage team members and assignments.</p>
        </div>
        {profile?.role === 'admin' && (
          <Button onClick={() => setIsAddModalOpen(true)} className="bg-[#1a67a3] hover:bg-[#145385] text-white">
            <FiUserPlus className="mr-2" /> Add Employee
          </Button>
        )}
      </div>

      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Team Lead</th>
              <th className="px-4 py-3">{profile?.role === 'tl' ? 'Today\'s Status' : 'Status'}</th>
              {profile?.role === 'admin' && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={profile?.role === 'admin' ? "5" : "4"} className="text-center py-8 text-gray-500">Loading...</td></tr>
            ) : employees.length === 0 ? (
              <tr><td colSpan={profile?.role === 'admin' ? "5" : "4"} className="text-center py-8 text-gray-500">No employees found.</td></tr>
            ) : (
              employees.map((emp) => (
                <tr key={emp.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 text-sm">
                  <td className="px-4 py-3">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded bg-[#1a67a3] flex items-center justify-center text-xs font-bold text-white">
                        {emp.full_name?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <p className="font-medium text-[#1a67a3] dark:text-blue-400 cursor-pointer hover:underline">{emp.full_name} <span className="text-gray-400 dark:text-gray-500 font-normal text-xs ml-1">({emp.employee_code})</span></p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center mt-0.5">
                          <FiMail className="mr-1" /> {emp.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 text-[10px] font-bold rounded-sm uppercase ${
                      emp.role === 'admin' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' :
                      emp.role === 'tl' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' :
                      'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                    }`}>
                      {emp.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    <span className="font-medium text-gray-700 dark:text-gray-300">
                      {emp.tl?.full_name || teamLeads.find(t => t.id === emp.tl_id)?.full_name || (profile?.role === 'tl' ? profile.full_name : 'Unassigned')}
                    </span>
                    {!emp.tl_id && emp.role === 'employee' && <span className="text-[10px] text-red-500 block mt-1">Needs TL Assignment</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col space-y-2">
                      {profile?.role !== 'tl' && (
                        emp.is_active ? (
                          <span className="flex items-center text-xs font-medium text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded w-max">
                            <FiCheckCircle className="mr-1" /> Active Account
                          </span>
                        ) : (
                          <span className="flex items-center text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded w-max">
                            <FiXCircle className="mr-1" /> Inactive Account
                          </span>
                        )
                      )}
                      
                      {(profile?.role === 'tl' || profile?.role === 'admin') && (
                        presentUsers.has(emp.id) ? (
                           <span className="text-green-600 dark:text-green-400 font-bold text-xs uppercase tracking-wider">Present</span>
                        ) : (
                           <span className="text-gray-500 dark:text-gray-400 font-bold text-xs uppercase tracking-wider">Absent</span>
                        )
                      )}
                    </div>
                  </td>
                  {profile?.role === 'admin' && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        {emp.role === 'employee' && (
                          <Button 
                            size="sm" 
                            className="text-xs px-2 py-1 bg-blue-100 text-blue-700 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-300"
                            onClick={() => openAssignModal(emp)}
                          >
                            Assign TL
                          </Button>
                        )}
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className={`text-xs px-2 py-1 border ${emp.is_active ? 'border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20' : 'border-green-300 text-green-600 hover:bg-green-50 dark:border-green-800 dark:text-green-400 dark:hover:bg-green-900/20'}`}
                          onClick={() => handleToggleActive(emp.id, emp.is_active)}
                        >
                          {emp.is_active ? 'Remove from Office' : 'Restore'}
                        </Button>
                        {!emp.is_active && (
                           <Button 
                             size="sm" 
                             variant="ghost" 
                             className="text-xs px-2 py-1 border border-red-500 bg-red-600 text-white hover:bg-red-700 dark:bg-red-800 dark:hover:bg-red-700"
                             onClick={async () => {
                                if(window.confirm("Are you sure you want to permanently delete this employee? This cannot be undone.")) {
                                   await supabase.from('profiles').delete().eq('id', emp.id);
                                   fetchData();
                                }
                             }}
                           >
                             Delete
                           </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add New Employee">
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
            <input type="text" value={addFormData.fullName} onChange={e => setAddFormData({...addFormData, fullName: e.target.value})} required className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 dark:text-white outline-none focus:border-[#1a67a3]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Auto-Generated Email</label>
            <input type="text" disabled value={generateAddEmail()} className="w-full bg-gray-100 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-500 outline-none cursor-not-allowed font-mono text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Employee Code</label>
              <input type="text" required className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 dark:text-white outline-none focus:border-[#1a67a3]" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role</label>
              <select value={addFormData.role} onChange={e => setAddFormData({...addFormData, role: e.target.value})} required className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 dark:text-white outline-none focus:border-[#1a67a3]">
                <option value="employee">Employee</option>
                <option value="tl">Team Lead</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Temporary Password</label>
              <input type="password" required className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 dark:text-white outline-none focus:border-[#1a67a3]" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Assign Team Lead</label>
              <select className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 dark:text-white outline-none focus:border-[#1a67a3]">
                <option value="">None (Unassigned)</option>
                {teamLeads.map(tl => (
                  <option key={tl.id} value={tl.id}>{tl.full_name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end pt-4 mt-6 border-t border-gray-200 dark:border-gray-700">
            <Button type="button" variant="ghost" onClick={() => setIsAddModalOpen(false)} className="mr-2 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300">Cancel</Button>
            <Button type="submit" className="bg-[#1a67a3] hover:bg-[#145385] text-white">Send Invite</Button>
          </div>
        </form>
      </Modal>
      <Modal isOpen={isAssignModalOpen} onClose={() => setIsAssignModalOpen(false)} title={`Assign Team Lead to ${selectedEmpForAssign?.full_name}`}>
        <form onSubmit={handleAssignTL} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Select Team Lead</label>
            <select 
              className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 dark:text-white outline-none focus:border-[#1a67a3]"
              value={selectedTlForAssign}
              onChange={(e) => setSelectedTlForAssign(e.target.value)}
            >
              <option value="">None (Unassigned)</option>
              {teamLeads.map(tl => (
                <option key={tl.id} value={tl.id}>{tl.full_name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end pt-4 mt-6 border-t border-gray-200 dark:border-gray-700">
            <Button type="button" variant="ghost" onClick={() => setIsAssignModalOpen(false)} className="mr-2 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300">Cancel</Button>
            <Button type="submit" className="bg-[#1a67a3] hover:bg-[#145385] text-white">Save Assignment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Employees;
