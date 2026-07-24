import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { FiTrendingUp, FiCheckCircle, FiClock, FiUsers, FiLayout } from 'react-icons/fi';

const COLORS = ['#1a67a3', '#2a7a40', '#e29b1a', '#d9534f', '#6c757d'];

const Dashboard = () => {
  const { profile } = useAuth();
  const [stats, setStats] = useState({ totalTasks: 0, completedTasks: 0, totalHours: 0, activeUsers: 0, activeProjects: 0 });
  const [pieData, setPieData] = useState([]);
  const [lineData, setLineData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [profile]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      let logsQuery = supabase.from('time_logs').select('*, user:profiles!user_id(full_name, tl_id), project:projects!project_id(name, status)');
      let tasksQuery = supabase.from('projects').select('*');

      if (profile?.role === 'employee') {
        logsQuery = logsQuery.eq('user_id', profile.id);
        if (profile.tl_id) {
           tasksQuery = tasksQuery.or(`assigned_to.eq.${profile.id},assigned_to.eq.${profile.tl_id}`);
        } else {
           tasksQuery = tasksQuery.eq('assigned_to', profile.id);
        }
      } else if (profile?.role === 'tl') {
        const { data: teamData } = await supabase.from('profiles').select('id').eq('tl_id', profile.id);
        const teamIds = teamData ? teamData.map(t => t.id) : [];
        logsQuery = logsQuery.in('user_id', [profile.id, ...teamIds]);
        tasksQuery = tasksQuery.or(`assigned_to.eq.${profile.id},created_by.eq.${profile.id}`);
      }

      const [logsRes, tasksRes] = await Promise.all([logsQuery, tasksQuery]);
      
      const logs = logsRes.data || [];
      const tasks = tasksRes.data || [];

      const totalHours = logs.reduce((sum, log) => sum + Number(log.hours), 0);
      const completedTasks = tasks.filter(t => t.status === 'Completed').length;
      const activeProjects = tasks.filter(t => t.type === 'project').length;
      
      setStats({
        totalTasks: tasks.filter(t => t.type !== 'project').length,
        completedTasks,
        activeProjects,
        totalHours: totalHours.toFixed(1),
        activeUsers: new Set(logs.map(l => l.user_id)).size
      });

      const statusCounts = tasks.filter(t => t.type !== 'project').reduce((acc, curr) => {
        acc[curr.status || 'New'] = (acc[curr.status || 'New'] || 0) + 1;
        return acc;
      }, {});
      setPieData(Object.keys(statusCounts).map(key => ({ name: key, value: statusCounts[key] })));

      const hoursByDate = logs.reduce((acc, curr) => {
        acc[curr.log_date] = (acc[curr.log_date] || 0) + Number(curr.hours);
        return acc;
      }, {});
      
      const sortedDates = Object.keys(hoursByDate).sort();
      setLineData(sortedDates.map(date => ({ date, hours: hoursByDate[date] })));

    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  if (loading) {
    return <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-gray-200 dark:border-gray-800 border-t-[#1a67a3] rounded-full animate-spin"></div></div>;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="pb-4 border-b border-gray-200 dark:border-gray-800">
        <h2 className="text-2xl font-normal text-gray-800 dark:text-gray-100">
          {profile?.role === 'admin' ? `Welcome ${profile?.company?.name || 'Company'}!` : profile?.role === 'tl' ? 'Team Productivity' : 'My Performance'}
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Analyze task completion and work hours over time.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {profile?.role === 'admin' && (
          <div className="bg-white dark:bg-gray-900 p-4 rounded border border-gray-200 dark:border-gray-800 shadow-sm flex items-center space-x-4">
            <div className="p-3 bg-blue-50 text-[#1a67a3] rounded"><FiLayout size={24} /></div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">Active Projects</p>
              <p className="text-2xl font-normal text-gray-800 dark:text-gray-100">{stats.activeProjects}</p>
            </div>
          </div>
        )}
        <div className="bg-white dark:bg-gray-900 p-4 rounded border border-gray-200 dark:border-gray-800 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-blue-50 text-[#1a67a3] rounded"><FiTrendingUp size={24} /></div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">Total Work Packages</p>
            <p className="text-2xl font-normal text-gray-800 dark:text-gray-100">{stats.totalTasks}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-900 p-4 rounded border border-gray-200 dark:border-gray-800 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-green-50 text-[#2a7a40] rounded"><FiCheckCircle size={24} /></div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">Completed WP</p>
            <p className="text-2xl font-normal text-gray-800 dark:text-gray-100">{stats.completedTasks}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-900 p-4 rounded border border-gray-200 dark:border-gray-800 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-yellow-50 text-[#e29b1a] rounded"><FiClock size={24} /></div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">Hours Logged</p>
            <p className="text-2xl font-normal text-gray-800 dark:text-gray-100">{stats.totalHours}h</p>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-900 p-4 rounded border border-gray-200 dark:border-gray-800 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded"><FiUsers size={24} /></div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">Active Resources</p>
            <p className="text-2xl font-normal text-gray-800 dark:text-gray-100">{stats.activeUsers}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Line Chart */}
        <div className="bg-white dark:bg-gray-900 p-6 rounded border border-gray-200 dark:border-gray-800 shadow-sm lg:col-span-2">
          <h3 className="text-md font-semibold text-gray-700 dark:text-gray-300 mb-6 uppercase tracking-wide">Productivity Timeline (Hours)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="date" stroke="#6b7280" tick={{fontSize: 12}} />
                <YAxis stroke="#6b7280" tick={{fontSize: 12}} />
                <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '4px', color: '#374151' }} />
                <Legend />
                <Line type="monotone" dataKey="hours" name="Hours Worked" stroke="#1a67a3" strokeWidth={3} dot={{ r: 4, fill: '#1a67a3' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart */}
        <div className="bg-white dark:bg-gray-900 p-6 rounded border border-gray-200 dark:border-gray-800 shadow-sm">
          <h3 className="text-md font-semibold text-gray-700 dark:text-gray-300 mb-6 uppercase tracking-wide">Task Status Distribution</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '4px', color: '#374151' }} />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
