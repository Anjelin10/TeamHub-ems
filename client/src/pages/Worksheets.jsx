import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { useSearchParams } from 'react-router-dom';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Input from '../components/Input';
import { useForm } from 'react-hook-form';
import { FiPlus, FiChevronRight, FiChevronDown, FiFilter, FiEdit2 } from 'react-icons/fi';

const TYPES = ['COMPONENT', 'TASK', 'SUMMARY TASK', 'FEATURE', 'EPIC', 'USER STORY', 'BUG', 'MILESTONE', 'DISCUSSIONS'];
const STATUSES = ['New', 'In Progress', 'Blocked', 'Review', 'Completed', 'Closed', 'On hold'];
const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent', 'Immediate'];

const Worksheets = () => {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  
  const [topLevelProjects, setTopLevelProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get('project') || '');
  
  const [workPackages, setWorkPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [showClosed, setShowClosed] = useState(false);
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  
  const [parentTask, setParentTask] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [assignees, setAssignees] = useState([]);

  const { register: registerCreate, handleSubmit: handleCreateSubmit, reset: resetCreate } = useForm();
  const { register: registerEdit, handleSubmit: handleEditSubmit, reset: resetEdit } = useForm();

  useEffect(() => {
    fetchTopLevelProjects();
    if (profile?.role === 'tl' || profile?.role === 'admin' || profile?.role === 'employee') {
      fetchAssignees();
    }
  }, [profile]);

  useEffect(() => {
    if (selectedProjectId) {
      setSearchParams({ project: selectedProjectId });
      fetchWorkPackages();
    } else if (topLevelProjects.length > 0) {
      // Auto-select first project if none selected
      setSelectedProjectId(topLevelProjects[0].id);
    } else {
      setWorkPackages([]);
      setLoading(false);
    }
  }, [selectedProjectId, topLevelProjects, showClosed]);

  const fetchTopLevelProjects = async () => {
    let query = supabase.from('projects').select('id, name').eq('type', 'project').order('created_at', { ascending: false });
    if (profile?.role === 'tl') {
      query = query.or(`assigned_to.eq.${profile.id},created_by.eq.${profile.id}`);
    } else if (profile?.role === 'employee') {
      if (profile.tl_id) {
         query = query.or(`assigned_to.eq.${profile.id},assigned_to.eq.${profile.tl_id}`);
      } else {
         query = query.eq('assigned_to', profile.id);
      }
    }
    const { data } = await query;
    if (data) setTopLevelProjects(data);
  };

  const fetchAssignees = async () => {
    let query = supabase.from('profiles').select('id, full_name');
    if (profile?.role === 'tl') {
      query = query.or(`tl_id.eq.${profile.id},id.eq.${profile.id}`);
    } else if (profile?.role === 'employee') {
      query = query.eq('id', profile.id);
    }
    const { data } = await query;
    if (data) setAssignees(data);
  };

  const fetchWorkPackages = async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    let query = supabase
      .from('projects')
      .select(`
        *, 
        assigned:profiles!assigned_to(full_name),
        time_logs(hours)
      `)
      .neq('type', 'project') 
      .order('created_at', { ascending: false });

    const { data, error } = await query;
    if (!error && data) {
      let filteredData = data;
      if (!showClosed) {
        filteredData = data.filter(d => d.status !== 'Completed' && d.status !== 'Closed');
      }

      const processedData = filteredData.map(item => {
        const spentTime = item.time_logs ? item.time_logs.reduce((acc, log) => acc + Number(log.hours), 0) : 0;
        return { ...item, spentTime };
      });

      const map = {};
      const roots = [];
      processedData.forEach(item => {
        item.children = [];
        map[item.id] = item;
      });
      processedData.forEach(item => {
        if (item.parent_id && map[item.parent_id]) {
          map[item.parent_id].children.push(item);
        } else if (item.parent_id === selectedProjectId) {
          // It's a root work package for the CURRENTLY selected project
          roots.push(item);
        }
      });
      setWorkPackages(roots);
    }
    setLoading(false);
  };

  const toggleExpand = (id) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) newExpanded.delete(id);
    else newExpanded.add(id);
    setExpandedRows(newExpanded);
  };

  const openCreateModal = (parent = null) => {
    if (!selectedProjectId) {
      alert("Please select a project first.");
      return;
    }
    setParentTask(parent);
    resetCreate({ type: 'TASK', status: 'New', priority: 'Normal' });
    setIsCreateOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    resetEdit({
      name: task.name,
      description: task.description || '',
      type: task.type,
      status: task.status,
      priority: task.priority || 'Normal',
      assigned_to: task.assigned_to || '',
      start_date: task.start_date || '',
      due_date: task.due_date || '',
      estimated_hours: task.estimated_hours || '',
      accountable_person: task.accountable_person || ''
    });
    setIsEditOpen(true);
  };

  const onCreateWorkPackage = async (data) => {
    const { error } = await supabase.from('projects').insert([{
      name: data.name,
      description: data.description,
      type: data.type,
      status: data.status,
      priority: data.priority,
      parent_id: parentTask ? parentTask.id : selectedProjectId, // Link to parent WP or Top Project
      created_by: profile.id,
      assigned_to: data.assigned_to || profile.id,
      start_date: data.start_date || null,
      due_date: data.due_date || null,
      estimated_hours: data.estimated_hours ? parseFloat(data.estimated_hours) : null,
      accountable_person: data.accountable_person || profile.id
    }]);

    if (!error) {
      setIsCreateOpen(false);
      setParentTask(null);
      await fetchWorkPackages();
    }
  };

  const onEditWorkPackage = async (data) => {
    const { error } = await supabase.from('projects').update({
      name: data.name,
      description: data.description,
      type: data.type,
      status: data.status,
      priority: data.priority,
      assigned_to: data.assigned_to || profile.id,
      start_date: data.start_date || null,
      due_date: data.due_date || null,
      estimated_hours: data.estimated_hours ? parseFloat(data.estimated_hours) : null,
      accountable_person: data.accountable_person || profile.id
    }).eq('id', editingTask.id);

    if (!error) {
      setIsEditOpen(false);
      setEditingTask(null);
      await fetchWorkPackages();
    }
  };

  const onDeleteWorkPackage = async (id) => {
    if (window.confirm("Are you sure you want to permanently delete this work package? This cannot be undone.")) {
      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (!error) await fetchWorkPackages();
    }
  };

  const getTypeColor = (type) => {
    switch (type?.toUpperCase()) {
      case 'COMPONENT': return 'text-purple-500';
      case 'TASK': return 'text-blue-500';
      case 'BUG': return 'text-red-500';
      case 'FEATURE': return 'text-green-500';
      case 'DISCUSSIONS': return 'text-yellow-500';
      default: return 'text-gray-400';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'New': return 'bg-blue-500';
      case 'In Progress': return 'bg-yellow-500';
      case 'Completed': return 'bg-green-600';
      case 'Closed': return 'bg-gray-500';
      default: return 'bg-gray-400';
    }
  };

  const renderRows = (items, depth = 0) => {
    return items.flatMap(item => {
      const hasChildren = item.children && item.children.length > 0;
      const isExpanded = expandedRows.has(item.id);
      
      const row = (
        <tr key={item.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 group">
          <td className="px-3 py-2.5 text-sm text-[#1a67a3] dark:text-blue-400">{item.id.substring(0, 4)}</td>
          <td className="px-3 py-2.5">
            <div className="flex items-center text-sm font-medium text-gray-800 dark:text-gray-100" style={{ paddingLeft: `${depth * 1.2}rem` }}>
              {hasChildren ? (
                <button onClick={() => toggleExpand(item.id)} className="mr-1.5 p-0.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded text-gray-500 dark:text-gray-400">
                  {isExpanded ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
                </button>
              ) : (
                <span className="w-5 mr-1.5 inline-block"></span>
              )}
              {profile?.role !== 'admin' ? (
                <span className="cursor-pointer hover:underline" onClick={() => openEditModal(item)}>{item.name}</span>
              ) : (
                <span>{item.name}</span>
              )}
              {(profile?.role === 'tl' || profile?.role === 'employee') && (
                <button 
                  onClick={() => openCreateModal(item)}
                  className="ml-2 text-xs opacity-0 group-hover:opacity-100 text-[#1a67a3] dark:text-blue-400 font-medium"
                >
                  + Create child
                </button>
              )}
            </div>
          </td>
          <td className={`px-3 py-2.5 text-xs font-bold uppercase ${getTypeColor(item.type)}`}>
            {item.type}
          </td>
          <td className="px-3 py-2.5 text-sm">
            <div className="flex items-center">
              <div className={`w-2 h-2 rounded-full mr-2 ${getStatusColor(item.status)}`}></div>
              <span className="text-gray-700 dark:text-gray-300">{item.status}</span>
            </div>
          </td>
          <td className="px-3 py-2.5">
            <div className="flex items-center text-sm text-gray-700 dark:text-gray-300">
              <div className="w-5 h-5 rounded-full bg-gray-800 dark:bg-gray-700 text-white flex items-center justify-center text-[10px] mr-1.5 font-bold">
                {item.assigned?.full_name?.substring(0,2).toUpperCase() || 'U'}
              </div>
              {item.assigned?.full_name || 'Unassigned'}
            </div>
          </td>
          <td className="px-3 py-2.5 text-sm text-gray-700 dark:text-gray-300">
            {item.priority || 'Normal'}
          </td>
          <td className="px-3 py-2.5 text-sm text-gray-700 dark:text-gray-300 font-medium">
            {item.spentTime > 0 ? `${item.spentTime}h` : '-'}
          </td>
          <td className="px-3 py-2.5 text-sm text-center">
            {profile?.role !== 'admin' && (
              <div className="flex items-center justify-center space-x-2">
                <button onClick={() => openEditModal(item)} className="text-gray-400 hover:text-[#1a67a3] dark:hover:text-blue-400 transition-colors">
                  <FiEdit2 size={16} />
                </button>
                <button onClick={() => onDeleteWorkPackage(item.id)} className="text-gray-400 hover:text-red-500 transition-colors">
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="16" width="16" xmlns="http://www.w3.org/2000/svg"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
              </div>
            )}
          </td>
        </tr>
      );

      if (hasChildren && isExpanded) {
        return [row, ...renderRows(item.children, depth + 1)];
      }
      return [row];
    });
  };

  return (
    <div className="space-y-4 max-w-[1400px] mx-auto bg-white dark:bg-gray-950 min-h-screen">
      <div className="flex justify-between items-center pb-2 border-b border-gray-200 dark:border-gray-900 dark:bg-gray-950">
        <div className="flex items-center space-x-4">
          <div>
            <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Work packages / Filtered by Project</div>
            <h2 className="text-2xl font-normal text-gray-800 dark:text-gray-100">Project View</h2>
          </div>
          <div className="ml-4">
            <select 
              className="bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200 text-sm rounded outline-none py-1.5 px-3 focus:border-blue-500 shadow-sm font-medium min-w-[200px]"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
            >
              {topLevelProjects.length === 0 ? (
                <option value="">No projects available</option>
              ) : (
                topLevelProjects.map(proj => (
                  <option key={proj.id} value={proj.id}>{proj.name}</option>
                ))
              )}
            </select>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {(profile?.role === 'tl' || profile?.role === 'employee') && (
            <Button onClick={() => openCreateModal()} className="bg-[#2a7a40] hover:bg-[#205c30] text-white h-8 text-sm px-3 flex items-center rounded-sm shadow-sm" disabled={!selectedProjectId}>
              <FiPlus className="mr-1" /> Create
            </Button>
          )}
          <Button 
            onClick={() => setShowClosed(!showClosed)}
            variant="ghost" 
            className={`border h-8 text-sm px-3 flex items-center rounded-sm transition-colors ${showClosed ? 'border-[#1a67a3] bg-blue-50 text-[#1a67a3] dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-400' : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
          >
            <FiFilter className="mr-1" /> {showClosed ? 'Showing Closed' : 'Hide Closed'}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto border border-gray-200 dark:border-gray-800 rounded shadow-sm dark:bg-gray-900">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-800 border-b-2 border-gray-200 dark:border-gray-800 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              <th className="px-3 py-3 w-16">ID ↑</th>
              <th className="px-3 py-3">SUBJECT</th>
              <th className="px-3 py-3 w-32">TYPE</th>
              <th className="px-3 py-3 w-36">STATUS</th>
              <th className="px-3 py-3 w-48">ASSIGNEE</th>
              <th className="px-3 py-3 w-28">PRIORITY</th>
              <th className="px-3 py-3 w-20">SP</th>
              <th className="px-3 py-3 w-16 text-center"></th>
            </tr>
          </thead>
          <tbody>
            {!selectedProjectId ? (
              <tr><td colSpan="8" className="text-center py-12 text-gray-500 dark:text-gray-400">Please select a project to view its work packages.</td></tr>
            ) : loading ? (
              <tr><td colSpan="8" className="text-center py-12 text-gray-500 dark:text-gray-400">Loading work packages...</td></tr>
            ) : workPackages.length === 0 ? (
              <tr><td colSpan="8" className="text-center py-12 text-gray-500 dark:text-gray-400">No work packages found in this project.</td></tr>
            ) : (
              renderRows(workPackages)
            )}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title={parentTask ? `Create Child for #${parentTask.id.substring(0,4)}` : "New Work Package"}>
        <form onSubmit={handleCreateSubmit(onCreateWorkPackage)} className="space-y-4">
          <Input label="Subject (Title) *" placeholder="e.g. Implement feature" {...registerCreate('name', { required: true })} />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
            <textarea className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded focus:border-[#1a67a3] dark:focus:border-blue-500 outline-none resize-none" rows="3" {...registerCreate('description')}></textarea>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Type</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerCreate('type')}>
                {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerCreate('status')}>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Priority</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerCreate('priority')}>
                {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Assignee</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerCreate('assigned_to')}>
                <option value={profile?.id}>Myself</option>
                {assignees.map(a => <option key={a.id} value={a.id}>{a.full_name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700 mt-6">
            <Button type="button" variant="ghost" onClick={() => setIsCreateOpen(false)} className="text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">Cancel</Button>
            <Button type="submit" className="bg-[#2a7a40] hover:bg-[#205c30] text-white">Save</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title={`Edit #${editingTask?.id?.substring(0,4) || ''}`}>
        <form onSubmit={handleEditSubmit(onEditWorkPackage)} className="space-y-4">
          <Input label="Subject (Title) *" {...registerEdit('name', { required: true })} />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
            <textarea className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none resize-none" rows="3" {...registerEdit('description')}></textarea>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Type</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerEdit('type')}>
                {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerEdit('status')}>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Priority</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerEdit('priority')}>
                {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Assignee</label>
              <select className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded outline-none" {...registerEdit('assigned_to')}>
                <option value={profile?.id}>Myself</option>
                {assignees.map(a => <option key={a.id} value={a.id}>{a.full_name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700 mt-6">
            <Button type="button" variant="ghost" onClick={() => setIsEditOpen(false)} className="text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">Cancel</Button>
            <Button type="submit" className="bg-[#1a67a3] hover:bg-[#145385] text-white">Update</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Worksheets;
