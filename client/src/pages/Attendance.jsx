import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Input from '../components/Input';
import { useForm } from 'react-hook-form';
import { FiClock, FiPlus, FiCalendar, FiList, FiChevronDown, FiChevronRight, FiMoreHorizontal, FiChevronLeft, FiDownload, FiEdit2, FiPieChart } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';

const Attendance = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('attendance'); // list, attendance, reports, leaves
  
  const [timeLogsByDate, setTimeLogsByDate] = useState({});
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedDates, setExpandedDates] = useState(new Set());
  
  const [weekOffset, setWeekOffset] = useState(0); 

  const [isLogTimeOpen, setIsLogTimeOpen] = useState(false);
  const [editingLogId, setEditingLogId] = useState(null);

  const [workPackages, setWorkPackages] = useState([]);
  const { register: registerLog, handleSubmit: handleLogSubmit, reset: resetLog } = useForm();
  
  // Admin Filters
  const [employees, setEmployees] = useState([]);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  
  const [attendanceMonth, setAttendanceMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [leaves, setLeaves] = useState([]);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const { register: registerLeave, handleSubmit: handleLeaveSubmit, reset: resetLeave } = useForm();
  
  // Reports State
  const [reportLogs, setReportLogs] = useState([]);
  const [reportStartDate, setReportStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1); // First of month
    return d.toISOString().split('T')[0];
  });
  const [reportEndDate, setReportEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  useEffect(() => {
    if (profile?.role === 'admin' || profile?.role === 'tl') fetchEmployees();
  }, [profile]);

  useEffect(() => {
    fetchData();
    if (profile?.role !== 'admin') fetchWorkPackagesForLogging();
  }, [profile, activeTab, weekOffset, selectedEmpId, reportStartDate, reportEndDate, attendanceMonth]);

  const fetchEmployees = async () => {
    let query = supabase.from('profiles').select('id, full_name, role, tl_id');
    if (profile?.role === 'tl') {
       query = query.or(`tl_id.eq.${profile.id},id.eq.${profile.id}`);
    }
    const { data } = await query;
    if (data) setEmployees(data);
  };

  const fetchWorkPackagesForLogging = async () => {
    let query = supabase.from('projects').select('id, name, type').neq('type', 'project');
    if (profile?.role === 'employee') {
       if (profile.tl_id) {
          query = query.or(`assigned_to.eq.${profile.id},assigned_to.eq.${profile.tl_id}`);
       } else {
          query = query.eq('assigned_to', profile.id);
       }
    }
    else if (profile?.role === 'tl') query = query.or(`assigned_to.eq.${profile.id},created_by.eq.${profile.id}`);
    
    const { data } = await query;
    if (data) setWorkPackages(data);
  };

  const getWeekRange = (offset) => {
    const curr = new Date();
    const first = curr.getDate() - curr.getDay() + 1 + (offset * 7); 
    const last = first + 6; 
    
    const startDate = new Date(curr.setDate(first));
    startDate.setHours(0,0,0,0);
    const endDate = new Date(curr.setDate(last));
    endDate.setHours(23,59,59,999);
    
    return { startDate, endDate };
  };

  const fetchData = async () => {
    setLoading(true);
    if (activeTab === 'list') {
      const { startDate, endDate } = getWeekRange(weekOffset);
      
      let query = supabase
        .from('time_logs')
        .select(`*, project:projects!project_id(name, type), user:profiles!user_id(full_name)`)
        .gte('log_date', startDate.toISOString().split('T')[0])
        .lte('log_date', endDate.toISOString().split('T')[0])
        .order('log_date', { ascending: false });
        
      if (profile?.role === 'employee') query = query.eq('user_id', profile.id);
      else if ((profile?.role === 'admin' || profile?.role === 'tl') && selectedEmpId) query = query.eq('user_id', selectedEmpId);
      else if (profile?.role === 'tl') {
         const teamIds = employees.map(e => e.id);
         query = query.in('user_id', teamIds.length ? teamIds : [profile.id]);
      }

      const { data } = await query;
      if (data) {
        const grouped = data.reduce((acc, log) => {
          if (!acc[log.log_date]) acc[log.log_date] = [];
          acc[log.log_date].push(log);
          return acc;
        }, {});
        setTimeLogsByDate(grouped);
        setExpandedDates(new Set(Object.keys(grouped)));
      }
    } else if (activeTab === 'attendance') {
      let query = supabase.from('attendance').select('*, user:profiles!user_id(full_name)').order('date', { ascending: false });
      
      if (attendanceMonth) {
         const [year, month] = attendanceMonth.split('-');
         const start = new Date(year, month - 1, 1).toISOString().split('T')[0];
         const end = new Date(year, month, 0).toISOString().split('T')[0];
         query = query.gte('date', start).lte('date', end);
      }

      if (profile?.role === 'employee') {
         query = query.eq('user_id', profile.id);
      } else if ((profile?.role === 'admin' || profile?.role === 'tl') && selectedEmpId) {
         query = query.eq('user_id', selectedEmpId);
      } else if (profile?.role === 'tl') {
         const teamIds = employees.map(e => e.id);
         query = query.in('user_id', teamIds.length ? teamIds : [profile.id]);
      }

      let leaveQuery = supabase.from('leaves').select('*, user:profiles!user_id(full_name)').eq('status', 'approved');
      if (attendanceMonth) {
         const [year, month] = attendanceMonth.split('-');
         const start = new Date(year, month - 1, 1).toISOString().split('T')[0];
         const end = new Date(year, month, 0).toISOString().split('T')[0];
         leaveQuery = leaveQuery.lte('start_date', end).gte('end_date', start);
      }
      if (profile?.role === 'employee') leaveQuery = leaveQuery.eq('user_id', profile.id);
      else if ((profile?.role === 'admin' || profile?.role === 'tl') && selectedEmpId) leaveQuery = leaveQuery.eq('user_id', selectedEmpId);
      else if (profile?.role === 'tl') {
         const teamIds = employees.map(e => e.id);
         leaveQuery = leaveQuery.in('user_id', teamIds.length ? teamIds : [profile.id]);
      }
      
      const [attRes, leaveRes] = await Promise.all([query, leaveQuery]);
      
      if (attRes.data) {
        let combined = [...attRes.data];
        if (leaveRes.data) {
           leaveRes.data.forEach(l => {
              let curr = new Date(l.start_date);
              let end = new Date(l.end_date);
              while(curr <= end) {
                 combined.push({
                    id: `leave-${l.id}-${curr.toISOString().split('T')[0]}`,
                    user_id: l.user_id,
                    user: l.user,
                    date: curr.toISOString().split('T')[0],
                    clock_in: null,
                    clock_out: null,
                    status: `Absent (Leave - ${l.reason})`
                 });
                 curr.setDate(curr.getDate() + 1);
              }
           });
        }
        combined.sort((a,b) => new Date(b.date) - new Date(a.date));
        setAttendanceLogs(combined);
        const today = new Date().toISOString().split('T')[0];
        const todayRecord = attRes.data.find(r => r.user_id === profile.id && r.date === today && r.clock_in && !r.clock_out);
        if (todayRecord) setActiveSession(todayRecord);
        else setActiveSession(null);
      }
    } else if (activeTab === 'leaves') {
      let query = supabase.from('leaves').select('*, user:profiles!user_id(full_name), tl:profiles!tl_id(full_name)').order('start_date', { ascending: false });
      if (profile?.role === 'employee') query = query.eq('user_id', profile.id);
      else if (profile?.role === 'tl') query = query.or(`user_id.eq.${profile.id},tl_id.eq.${profile.id}`);
      if (profile?.role === 'admin' && selectedEmpId) query = query.eq('user_id', selectedEmpId);
      
      const { data } = await query;
      if (data) setLeaves(data);
    } else if (activeTab === 'reports') {
      let query = supabase
        .from('time_logs')
        .select(`*, project:projects!project_id(name, type, parent_id), user:profiles!user_id(full_name, role)`)
        .gte('log_date', reportStartDate)
        .lte('log_date', reportEndDate);
        
      if (selectedEmpId) query = query.eq('user_id', selectedEmpId);
      
      const { data } = await query;
      if (data) setReportLogs(data);
    }
    setLoading(false);
  };

  const toggleExpandDate = (date) => {
    const newExp = new Set(expandedDates);
    if (newExp.has(date)) newExp.delete(date);
    else newExp.add(date);
    setExpandedDates(newExp);
  };

  const formatDateLabel = (dateStr) => {
    const d = new Date(dateStr);
    const today = new Date();
    const isToday = d.toDateString() === today.toDateString();
    
    return (
      <span className="flex items-center space-x-2 text-lg font-normal text-white">
        <span>{d.toLocaleDateString('en-US', { weekday: 'long' })} {d.toLocaleDateString('en-US', { day: '2-digit' })}</span>
        {isToday && <span className="text-xs font-semibold text-gray-400 bg-gray-800 px-2 py-0.5 rounded">today</span>}
      </span>
    );
  };

  const convertDecimalToTime = (decimalHours) => {
    const hrs = Math.floor(decimalHours);
    const mins = Math.round((decimalHours - hrs) * 60);
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins}m`;
  };

  const handleClockIn = async () => {
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase.from('attendance').insert([{
      user_id: profile.id, date: today, clock_in: new Date().toISOString(), status: 'present'
    }]).select();
    if (!error && data) {
      setActiveSession(data[0]);
      await fetchData();
    }
  };

  const handleClockOut = async () => {
    if (!activeSession) return;
    const clockOutTime = new Date();
    const clockInTime = new Date(activeSession.clock_in);
    const durationHours = (clockOutTime - clockInTime) / (1000 * 60 * 60);

    let finalStatus = 'present';
    if (durationHours > 9) finalStatus = 'present (overtime)';
    else if (durationHours < 4.5) finalStatus = 'half day';

    const { error } = await supabase.from('attendance').update({ 
      clock_out: clockOutTime.toISOString(),
      status: finalStatus
    }).eq('id', activeSession.id);

    if (!error) {
      setActiveSession(null);
      await fetchData();
    }
  };

  const exportCSV = () => {
    const headers = ['Employee', 'Date', 'Clock In', 'Clock Out', 'Status'];
    const rows = attendanceLogs.map(log => [
      log.user?.full_name || 'N/A',
      log.date,
      log.clock_in ? new Date(log.clock_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '-',
      log.clock_out ? new Date(log.clock_out).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : (log.status.includes('Leave') ? '-' : 'Active'),
      log.status
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `attendance_${attendanceMonth || 'all'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const onLeaveSubmit = async (data) => {
    let tl_id = profile.tl_id;
    if (!tl_id && profile.role === 'employee') {
       const { data: profData } = await supabase.from('profiles').select('tl_id').eq('id', profile.id).single();
       if (profData) tl_id = profData.tl_id;
    }
    const { error } = await supabase.from('leaves').insert([{
      user_id: profile.id,
      tl_id: tl_id || null,
      start_date: data.start_date,
      end_date: data.end_date,
      reason: data.reason
    }]);
    if (!error) {
       setIsLeaveModalOpen(false);
       resetLeave();
       await fetchData();
    } else {
       alert("Error submitting leave: " + error.message);
    }
  };

  const updateLeaveStatus = async (leaveId, newStatus) => {
    const { error } = await supabase.from('leaves').update({ status: newStatus }).eq('id', leaveId);
    if (!error) await fetchData();
  };

  const openLogModal = (log = null) => {
    if (log) {
      setEditingLogId(log.id);
      resetLog({ date: log.log_date, hours: log.hours, project_id: log.project_id, activity: log.activity, comment: log.comment });
    } else {
      setEditingLogId(null);
      resetLog({ date: new Date().toISOString().split('T')[0], hours: '', project_id: '', activity: 'Development', comment: '' });
    }
    setIsLogTimeOpen(true);
  };

  const onLogTime = async (data) => {
    if (editingLogId) {
      const { error } = await supabase.from('time_logs').update({
        project_id: data.project_id, log_date: data.date, hours: parseFloat(data.hours), activity: data.activity, comment: data.comment
      }).eq('id', editingLogId);
      if (!error) { setIsLogTimeOpen(false); await fetchData(); }
    } else {
      const { error } = await supabase.from('time_logs').insert([{
        user_id: profile.id, project_id: data.project_id, log_date: data.date, hours: parseFloat(data.hours), activity: data.activity, comment: data.comment
      }]);
      if (!error) { setIsLogTimeOpen(false); await fetchData(); }
    }
  };

  const onDeleteLog = async (id) => {
    if (window.confirm('Are you sure you want to delete this time log?')) {
      const { error } = await supabase.from('time_logs').delete().eq('id', id);
      if (!error) await fetchData();
    }
  };

  const renderTimeLogs = () => {
    if (loading) return <div className="text-center py-8 text-gray-400">Loading...</div>;
    
    const { startDate } = getWeekRange(weekOffset);
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      weekDays.push(d.toISOString().split('T')[0]);
    }

    return weekDays.map(date => {
      const logs = timeLogsByDate[date] || [];
      const isExpanded = expandedDates.has(date);
      const totalHours = logs.reduce((acc, curr) => acc + Number(curr.hours), 0);
      
      return (
        <div key={date} className="mb-4 bg-gray-900 border border-gray-800 rounded-lg shadow-sm overflow-hidden">
          <div 
            className="flex justify-between items-center p-4 cursor-pointer hover:bg-gray-800/50 transition-colors"
            onClick={() => toggleExpandDate(date)}
          >
            <div className="flex items-center space-x-3">
              <div className="text-gray-500">
                {isExpanded ? <FiChevronDown size={20} /> : <FiChevronRight size={20} />}
              </div>
              {formatDateLabel(date)}
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-sm text-gray-400 font-medium">
                {logs.length} Time {logs.length === 1 ? 'entry' : 'entries'} - {convertDecimalToTime(totalHours)}
              </div>
              {profile?.role !== 'admin' && (
                <button 
                  onClick={(e) => { e.stopPropagation(); resetLog({ date: date, hours: '', project_id: '', activity: 'Development', comment: '' }); setEditingLogId(null); setIsLogTimeOpen(true); }}
                  className="p-1.5 text-gray-400 hover:text-green-400 hover:bg-green-900/20 rounded transition-colors"
                >
                  <FiPlus size={18} />
                </button>
              )}
            </div>
          </div>
          
          <AnimatePresence>
            {isExpanded && logs.length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden border-t border-gray-800"
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-xs font-semibold text-gray-400 border-b border-gray-800">
                      <th className="px-5 py-2 w-24">Hours</th>
                      <th className="px-5 py-2 w-1/3">Subject</th>
                      <th className="px-5 py-2 w-1/4">Project</th>
                      <th className="px-5 py-2">User</th>
                      <th className="px-5 py-2 w-32">Activity</th>
                      {profile?.role !== 'admin' && <th className="px-5 py-2 w-10 text-center"></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map(log => (
                      <tr key={log.id} className="border-b last:border-b-0 border-gray-800 hover:bg-gray-800/30 text-sm">
                        <td className="px-5 py-3 font-medium text-gray-200">{convertDecimalToTime(log.hours)}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center">
                            <span className="text-[10px] font-bold text-blue-400 uppercase mr-2">{log.project?.type}</span>
                            <span className="text-gray-300 font-medium truncate max-w-[200px] block">{log.comment || 'Task Update'}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 font-medium text-blue-400">{log.project?.name}</td>
                        <td className="px-5 py-3 text-gray-400">{log.user?.full_name}</td>
                        <td className="px-5 py-3 text-gray-400">{log.activity}</td>
                        {profile?.role !== 'admin' && (
                          <td className="px-5 py-3 text-center">
                            <div className="flex items-center justify-center space-x-3">
                              <button onClick={() => openLogModal(log)} className="text-gray-400 hover:text-blue-400 transition-colors">
                                <FiEdit2 size={16} />
                              </button>
                              <button onClick={() => onDeleteLog(log.id)} className="text-gray-400 hover:text-red-400 transition-colors">
                                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="16" width="16" xmlns="http://www.w3.org/2000/svg"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    });
  };

  const renderReports = () => {
    if (loading) return <div className="text-center py-8 text-gray-400">Generating report...</div>;

    // Grouping logic for the report
    // We group by Project -> User
    const reportData = {};
    let totalReportHours = 0;

    reportLogs.forEach(log => {
      const projName = log.project?.name || 'Unknown Project';
      const userName = log.user?.full_name || 'Unknown User';
      const hours = parseFloat(log.hours) || 0;
      
      if (!reportData[projName]) {
        reportData[projName] = { total: 0, users: {} };
      }
      if (!reportData[projName].users[userName]) {
        reportData[projName].users[userName] = 0;
      }
      
      reportData[projName].users[userName] += hours;
      reportData[projName].total += hours;
      totalReportHours += hours;
    });

    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 space-y-4 md:space-y-0">
            <h3 className="text-lg font-semibold text-white">Time Tracking Summary</h3>
            <div className="flex space-x-4 items-center">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Start Date</label>
                <input type="date" value={reportStartDate} onChange={e => setReportStartDate(e.target.value)} className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded outline-none py-1.5 px-3 focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">End Date</label>
                <input type="date" value={reportEndDate} onChange={e => setReportEndDate(e.target.value)} className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded outline-none py-1.5 px-3 focus:border-blue-500" />
              </div>
            </div>
          </div>

          {Object.keys(reportData).length === 0 ? (
            <div className="text-center py-12 text-gray-500 border border-dashed border-gray-700 rounded">No time logged for this period and filter.</div>
          ) : (
            <>
              <div className="mb-6 p-4 bg-blue-900/20 border border-blue-900 rounded-lg flex items-center justify-between">
                <div>
                  <div className="text-sm text-blue-400 font-medium">Total Logged Time</div>
                  <div className="text-3xl font-bold text-white">{convertDecimalToTime(totalReportHours)}</div>
                </div>
                <FiPieChart size={32} className="text-blue-500 opacity-50" />
              </div>

              <div className="overflow-hidden border border-gray-800 rounded">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      <th className="px-5 py-3">Work Package / Project</th>
                      <th className="px-5 py-3">Employee</th>
                      <th className="px-5 py-3 text-right">Hours Logged</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(reportData).map(([projName, projData]) => (
                      <React.Fragment key={projName}>
                        <tr className="bg-gray-800/50 border-b border-gray-700">
                          <td className="px-5 py-3 font-semibold text-white" colSpan="2">{projName}</td>
                          <td className="px-5 py-3 font-bold text-blue-400 text-right">{convertDecimalToTime(projData.total)}</td>
                        </tr>
                        {Object.entries(projData.users).map(([userName, hours]) => (
                          <tr key={`${projName}-${userName}`} className="border-b border-gray-800 last:border-b-0 hover:bg-gray-800/30">
                            <td className="px-5 py-3"></td>
                            <td className="px-5 py-3 text-gray-300 flex items-center">
                              <div className="w-5 h-5 rounded-full bg-gray-700 text-white flex items-center justify-center text-[10px] mr-2 font-bold">
                                {userName.substring(0,2).toUpperCase()}
                              </div>
                              {userName}
                            </td>
                            <td className="px-5 py-3 text-gray-400 text-right font-medium">{convertDecimalToTime(hours)}</td>
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </motion.div>
    );
  };

  const { startDate, endDate } = getWeekRange(weekOffset);
  const weekLabel = `${startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return (
    <div className="space-y-4 max-w-6xl mx-auto min-h-screen pb-12">
      <div className="flex justify-between items-center pb-2 flex-wrap gap-4">
        <h2 className="text-2xl font-bold text-white tracking-tight">Time & Attendance</h2>
        
        {(profile?.role === 'admin' || profile?.role === 'tl') && (
          <div className="flex items-center bg-gray-900 border border-gray-800 rounded px-3 py-1.5 shadow-sm">
            <span className="text-sm text-gray-400 mr-3">{profile?.role === 'admin' ? 'Global Filter:' : 'Team Filter:'}</span>
            <select 
              className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded outline-none py-1 px-2 focus:border-blue-500"
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
            >
              <option value="">{profile?.role === 'admin' ? 'All Employees' : 'My Team (All)'}</option>
              {profile?.role === 'tl' && <option value={profile.id}>Myself Only</option>}
              {employees.filter(emp => emp.id !== profile.id).map(emp => (
                <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.role})</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-b border-gray-800 mb-6 bg-gray-900 px-2 pt-2 rounded-t shadow-sm">
        <div className="flex space-x-1">
          {profile?.role !== 'admin' && (
            <button 
              onClick={() => setActiveTab('list')}
              className={`flex items-center px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'list' ? 'border-blue-500 text-blue-400' : 'border-transparent text-gray-400 hover:text-gray-200'}`}
            >
              <FiList className="mr-2" /> Time Logs
            </button>
          )}
          
          {profile?.role === 'admin' && (
            <button 
              onClick={() => setActiveTab('reports')}
              className={`flex items-center px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'reports' ? 'border-blue-500 text-blue-400' : 'border-transparent text-gray-400 hover:text-gray-200'}`}
            >
              <FiPieChart className="mr-2" /> Reports
            </button>
          )}

          <button 
            onClick={() => setActiveTab('attendance')}
            className={`flex items-center px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'attendance' ? 'border-blue-500 text-blue-400' : 'border-transparent text-gray-400 hover:text-gray-200'}`}
          >
            <FiCalendar className="mr-2" /> Attendance
          </button>
          
          <button 
            onClick={() => setActiveTab('leaves')}
            className={`flex items-center px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'leaves' ? 'border-blue-500 text-blue-400' : 'border-transparent text-gray-400 hover:text-gray-200'}`}
          >
            <FiCalendar className="mr-2" /> Leaves
          </button>
        </div>
        
        {activeTab === 'list' && (
          <div className="flex items-center space-x-4 mb-2">
            <div className="flex items-center bg-gray-800 rounded px-2 py-1 shadow-inner">
              <button onClick={() => setWeekOffset(prev => prev - 1)} className="p-1 hover:text-white text-gray-400"><FiChevronLeft /></button>
              <span className="px-3 text-sm font-medium text-gray-200">{weekLabel}</span>
              <button onClick={() => setWeekOffset(prev => prev + 1)} className="p-1 hover:text-white text-gray-400"><FiChevronRight /></button>
              {weekOffset !== 0 && (
                <button onClick={() => setWeekOffset(0)} className="ml-2 px-2 py-0.5 text-xs bg-gray-700 text-gray-300 rounded hover:bg-gray-600">Today</button>
              )}
            </div>
            
            {profile?.role !== 'admin' && (
              <Button onClick={() => openLogModal()} className="bg-green-600 hover:bg-green-500 text-white text-sm px-4 py-1.5 rounded flex items-center shadow-sm">
                <FiPlus className="mr-1" /> Log time
              </Button>
            )}
          </div>
        )}
      </div>

      {activeTab === 'list' && <div className="space-y-2">{renderTimeLogs()}</div>}
      
      {activeTab === 'reports' && profile?.role === 'admin' && renderReports()}

      {activeTab === 'attendance' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex justify-between items-center mb-4 bg-gray-900 p-4 rounded-lg border border-gray-800">
            <div className="flex items-center space-x-4">
              <div className="text-lg font-semibold text-white">Attendance Log</div>
              <input type="month" value={attendanceMonth} onChange={(e) => setAttendanceMonth(e.target.value)} className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded outline-none py-1 px-2 focus:border-blue-500" />
            </div>
            
            <div className="flex items-center space-x-3">
              <Button onClick={exportCSV} variant="ghost" className="border border-gray-700 hover:bg-gray-800 text-gray-300 text-sm py-1.5 rounded flex items-center">
                <FiDownload className="mr-2" /> Export CSV
              </Button>

              {profile?.role !== 'admin' && (
                !activeSession ? (
                  <Button onClick={handleClockIn} className="bg-green-600 hover:bg-green-500 text-white shadow-sm flex items-center text-sm py-1.5 rounded">
                    <FiClock className="mr-2" /> Clock In
                  </Button>
                ) : (
                  <Button onClick={handleClockOut} className="bg-red-600 hover:bg-red-500 text-white shadow-sm flex items-center text-sm py-1.5 rounded">
                    Clock Out
                  </Button>
                )
              )}
            </div>
          </div>

          <div className="border border-gray-800 rounded bg-gray-900 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-800 border-b border-gray-700 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  <th className="px-5 py-4">Employee</th>
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">Clock In</th>
                  <th className="px-5 py-4">Clock Out</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                   <tr><td colSpan="5" className="text-center py-8 text-gray-400">Loading records...</td></tr>
                ) : attendanceLogs.length === 0 ? (
                   <tr><td colSpan="5" className="text-center py-8 text-gray-400">No attendance records found.</td></tr>
                ) : (
                  attendanceLogs.map(log => (
                    <tr key={log.id} className="border-b border-gray-800 hover:bg-gray-800/50 text-sm text-gray-200 transition-colors">
                      <td className="px-5 py-3 font-medium text-blue-400">{log.user?.full_name}</td>
                      <td className="px-5 py-3">{log.date}</td>
                      <td className="px-5 py-3 text-gray-400">{log.clock_in ? new Date(log.clock_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '-'}</td>
                      <td className="px-5 py-3 text-gray-400">{log.clock_out ? new Date(log.clock_out).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Active Session'}</td>
                      <td className="px-5 py-3">
                        {log.status.includes('Leave') ? (
                          <div className="flex flex-col">
                            <span className="px-2 py-1 rounded text-xs font-semibold uppercase bg-red-900/30 text-red-400 border border-red-800 w-max mb-1 shadow-sm">
                              Absent
                            </span>
                            <span className="text-[10px] text-gray-400">Reason: {log.status.replace('Absent (Leave - ', '').replace(')', '')}</span>
                          </div>
                        ) : (
                          <span className={`px-2 py-1 rounded text-xs font-semibold uppercase ${!log.clock_out ? 'bg-blue-900/30 text-blue-400 border border-blue-800' : 'bg-green-900/30 text-green-400 border border-green-800'}`}>
                            {!log.clock_out ? 'Active' : log.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {activeTab === 'leaves' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex justify-between items-center mb-4 bg-gray-900 p-4 rounded-lg border border-gray-800">
            <div className="text-lg font-semibold text-white">Leave Requests</div>
            {profile?.role !== 'admin' && (
              <Button onClick={() => setIsLeaveModalOpen(true)} className="bg-blue-600 hover:bg-blue-500 text-white text-sm px-4 py-1.5 rounded shadow-sm flex items-center">
                <FiPlus className="mr-2" /> Request Leave
              </Button>
            )}
          </div>
          <div className="border border-gray-800 rounded bg-gray-900 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-800 border-b border-gray-700 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  <th className="px-5 py-4">Employee</th>
                  <th className="px-5 py-4">Dates</th>
                  <th className="px-5 py-4">Reason</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {leaves.length === 0 ? (
                   <tr><td colSpan="5" className="text-center py-8 text-gray-400">No leave requests found.</td></tr>
                ) : (
                  leaves.map(l => (
                    <tr key={l.id} className="border-b border-gray-800 hover:bg-gray-800/50 text-sm text-gray-200">
                      <td className="px-5 py-3 font-medium text-blue-400">{l.user?.full_name}</td>
                      <td className="px-5 py-3">{l.start_date} to {l.end_date}</td>
                      <td className="px-5 py-3 text-gray-400">{l.reason}</td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-1 rounded text-xs font-semibold uppercase ${l.status === 'approved' ? 'bg-green-900/30 text-green-400' : l.status === 'rejected' ? 'bg-red-900/30 text-red-400' : 'bg-yellow-900/30 text-yellow-400'}`}>
                          {l.status} {l.status !== 'pending' && l.tl?.full_name ? `by ${l.tl.full_name}` : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {(profile?.role === 'tl' || profile?.role === 'admin') && l.status === 'pending' && l.user_id !== profile.id && (
                          <div className="flex justify-end space-x-2">
                            <Button size="sm" onClick={() => updateLeaveStatus(l.id, 'approved')} className="bg-green-600/20 text-green-400 hover:bg-green-600/40 text-xs px-2 py-1">Approve</Button>
                            <Button size="sm" onClick={() => updateLeaveStatus(l.id, 'rejected')} className="bg-red-600/20 text-red-400 hover:bg-red-600/40 text-xs px-2 py-1">Reject</Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Log Time Modal */}
      <Modal isOpen={isLogTimeOpen} onClose={() => setIsLogTimeOpen(false)} title={editingLogId ? "Edit time log" : "Log time"}>
        <form onSubmit={handleLogSubmit(onLogTime)} className="space-y-4">
          <Input label="Date *" type="date" {...registerLog('date', { required: true })} />
          <Input label="Hours *" type="number" step="0.1" placeholder="e.g. 2.5" {...registerLog('hours', { required: true, min: 0.1 })} />
          
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Work package *</label>
            <select className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded focus:border-blue-500 outline-none shadow-sm text-white" {...registerLog('project_id', { required: true })}>
              <option value="">Type to search or select...</option>
              {workPackages.map(wp => (
                <option key={wp.id} value={wp.id}>#{wp.id.substring(0,4)} - {wp.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Activity</label>
            <select className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded focus:border-blue-500 outline-none shadow-sm text-white" {...registerLog('activity')}>
              <option value="Development">Development</option>
              <option value="Design">Design</option>
              <option value="Testing">Testing</option>
              <option value="Meeting">Meeting</option>
              <option value="Support">Support</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Comment</label>
            <textarea rows="3" className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded focus:border-blue-500 outline-none shadow-sm resize-none text-white" {...registerLog('comment')}></textarea>
          </div>

          <div className="flex justify-end space-x-2 pt-4 mt-6 border-t border-gray-700">
            <Button type="button" variant="ghost" onClick={() => setIsLogTimeOpen(false)} className="border border-gray-600 bg-gray-800 text-gray-300 hover:bg-gray-700">Cancel</Button>
            <Button type="submit" className="bg-green-600 hover:bg-green-500 text-white">{editingLogId ? "Update Log" : "Save Log"}</Button>
          </div>
        </form>
      </Modal>

      {/* Leave Modal */}
      <Modal isOpen={isLeaveModalOpen} onClose={() => setIsLeaveModalOpen(false)} title="Request Leave">
        <form onSubmit={handleLeaveSubmit(onLeaveSubmit)} className="space-y-4">
          <Input label="Start Date *" type="date" {...registerLeave('start_date', { required: true })} />
          <Input label="End Date *" type="date" {...registerLeave('end_date', { required: true })} />
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Reason *</label>
            <textarea rows="3" className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded focus:border-blue-500 outline-none shadow-sm resize-none text-white" {...registerLeave('reason', { required: true })}></textarea>
          </div>
          <div className="flex justify-end space-x-2 pt-4 mt-6 border-t border-gray-700">
            <Button type="button" variant="ghost" onClick={() => setIsLeaveModalOpen(false)} className="border border-gray-600 bg-gray-800 text-gray-300 hover:bg-gray-700">Cancel</Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Attendance;
