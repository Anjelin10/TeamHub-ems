import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Input from '../components/Input';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiMoreHorizontal } from 'react-icons/fi';

const PROJECT_TYPES = ['E-Commerce', 'Design', 'Operations', 'Support', 'Meeting'];

const Projects = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [assignees, setAssignees] = useState([]);

  const { register, handleSubmit, reset } = useForm();

  useEffect(() => {
    fetchProjects();
    if (profile?.role === 'admin' || profile?.role === 'tl') {
      fetchAssignees();
    }
  }, [profile]);

  const fetchAssignees = async () => {
    let query = supabase.from('profiles').select('id, full_name, role');
    if (profile?.role === 'admin') {
      query = query.eq('role', 'tl'); // Admin assigns to TL
    } else if (profile?.role === 'tl') {
      query = query.eq('tl_id', profile.id); // TL assigns to EMP
    }
    const { data } = await query;
    if (data) setAssignees(data);
  };

  const fetchProjects = async () => {
    setLoading(true);
    let query = supabase
      .from('projects')
      .select('*, assigned:profiles!assigned_to(full_name)')
      .eq('type', 'project') // Identify top-level projects
      .order('created_at', { ascending: false });

    if (profile?.role === 'tl') {
      query = query.or(`assigned_to.eq.${profile.id},created_by.eq.${profile.id}`);
    } else if (profile?.role === 'employee') {
      if (profile.tl_id) {
        query = query.or(`assigned_to.eq.${profile.id},assigned_to.eq.${profile.tl_id}`);
      } else {
        query = query.eq('assigned_to', profile.id);
      }
    }

    const { data, error } = await query;
    if (!error && data) {
      setProjects(data);
    }
    setLoading(false);
  };

  const onCreateProject = async (data) => {
    const { error } = await supabase.from('projects').insert([{
      name: data.name,
      type: 'project', // Top level is always project, we can store category in description or another column, but for now we map their "Type" to name/description if needed, or just let 'type' be 'project' and store category.
      description: `Category: ${data.category}`,
      status: 'New',
      created_by: profile.id,
      assigned_to: data.assigned_to || profile.id
    }]);

    if (!error) {
      setIsCreateOpen(false);
      reset();
      fetchProjects();
    } else {
      alert('Error creating project');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center pb-4 border-b border-gray-200 dark:border-gray-800">
        <div>
          <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Projects / Active projects</div>
          <h2 className="text-2xl font-normal text-gray-800 dark:text-gray-100">Active projects</h2>
        </div>
        {(profile?.role === 'admin' || profile?.role === 'tl') && (
          <Button onClick={() => setIsCreateOpen(true)} className="bg-[#2a7a40] hover:bg-[#205c30] text-white">
            <FiPlus className="mr-1" /> Add project
          </Button>
        )}
      </div>

      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-800 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Assignee</th>
              <th className="px-4 py-3">Created On</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" className="text-center py-8 text-gray-500 dark:text-gray-400">Loading projects...</td></tr>
            ) : projects.length === 0 ? (
              <tr><td colSpan="5" className="text-center py-8 text-gray-500 dark:text-gray-400">No active projects found.</td></tr>
            ) : (
              projects.map(p => (
                <tr key={p.id} onClick={() => navigate(`/dashboard/worksheets?project=${p.id}`)} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer">
                  <td className="px-4 py-3 font-medium text-[#1a67a3] hover:underline">{p.name}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{p.status}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{p.description?.replace('Category: ', '')}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{p.assigned?.full_name || 'Unassigned'}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{new Date(p.created_at).toLocaleDateString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="New Project">
        <form onSubmit={handleSubmit(onCreateProject)} className="space-y-4">
          <Input label="Project Name *" placeholder="e.g. Website Redesign" {...register('name', { required: true })} />
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Category (Mandatory) *</label>
            <select className="w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded focus:border-[#1a67a3] focus:ring-1 focus:ring-[#1a67a3] outline-none" {...register('category', { required: true })}>
              <option value="">Select category...</option>
              {PROJECT_TYPES.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Assign To</label>
            <select className="w-full px-3 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded focus:border-[#1a67a3] focus:ring-1 focus:ring-[#1a67a3] outline-none" {...register('assigned_to')}>
              <option value="">Select Assignee</option>
              <option value={profile?.id}>Myself</option>
              {assignees.map(a => (
                <option key={a.id} value={a.id}>{a.full_name} ({a.role})</option>
              ))}
            </select>
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-gray-200 dark:border-gray-800 mt-6">
            <Button type="button" variant="ghost" onClick={() => setIsCreateOpen(false)} className="text-gray-600 dark:text-gray-400 hover:bg-gray-100">Cancel</Button>
            <Button type="submit" className="bg-[#2a7a40] hover:bg-[#205c30] text-white">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Projects;
