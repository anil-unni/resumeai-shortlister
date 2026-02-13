import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, Briefcase, MapPin, DollarSign, Sparkles, Building, PlayCircle, Star, Save, X } from 'lucide-react';
import { JobRole } from '../types';
import { getJobRoles, addJobRole, updateJobRole, deleteJobRole, getSettings } from '../services/storage';
import { generateJobDescription } from '../services/gemini';
import { Button, Input, TextArea } from '../components/ui';

export const JobRoles: React.FC = () => {
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [currentRole, setCurrentRole] = useState<Partial<JobRole>>({});
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    loadRoles();
  }, []);

  const loadRoles = () => {
    setRoles(getJobRoles());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRole.title || !currentRole.requiredSkills) return;

    const roleData: JobRole = {
      id: currentRole.id || crypto.randomUUID(),
      title: currentRole.title,
      description: currentRole.description,
      location: currentRole.location,
      salaryRange: currentRole.salaryRange,
      workMode: currentRole.workMode,
      requiredSkills: currentRole.requiredSkills,
      minExperience: Number(currentRole.minExperience) || 0,
      customConditions: currentRole.customConditions || '',
      createdAt: currentRole.createdAt || Date.now(),
    };

    if (currentRole.id) {
      updateJobRole(roleData);
    } else {
      addJobRole(roleData);
    }

    loadRoles();
    resetForm();
  };

  const handleGenerateDescription = async () => {
    if (!currentRole.title || !currentRole.requiredSkills) {
      alert("Please enter a Title and Skills first to generate a description.");
      return;
    }
    const settings = getSettings();
    if (!settings.apiKey) {
      alert("API Key is missing in Settings.");
      return;
    }

    setIsGenerating(true);
    try {
      const desc = await generateJobDescription(currentRole.title, currentRole.requiredSkills, settings.apiKey);
      setCurrentRole(prev => ({ ...prev, description: desc }));
    } catch (error) {
      alert("Failed to generate description: " + (error as Error).message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this job role?')) {
      deleteJobRole(id);
      loadRoles();
    }
  };

  const resetForm = () => {
    setCurrentRole({});
    setIsEditing(false);
  };

  return (
    <div className="max-w-5xl mx-auto pb-12">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-blue-600" /> Job Openings
          </h2>
          <p className="text-gray-500 text-sm mt-1">Manage active hiring pipelines and criteria.</p>
        </div>

        {!isEditing && (
          <Button onClick={() => setIsEditing(true)} className="shadow-sm">
            <Plus className="w-4 h-4 mr-2" /> CREATE NEW ROLE
          </Button>
        )}
      </div>

      {isEditing && (
        <div className="bg-white rounded-xl shadow-lg border border-blue-100 overflow-hidden mb-8 animate-in slide-in-from-top-4 duration-300">
          <div className="bg-blue-50/50 px-6 py-4 border-b border-blue-100 flex justify-between items-center">
            <h3 className="font-semibold text-blue-900 uppercase tracking-wide text-sm flex items-center gap-2">
              {currentRole.id ? <Edit2 className="w-4 h-4" /> : <Star className="w-4 h-4" />}
              {currentRole.id ? 'Edit Job Role' : 'Create New Position'}
            </h3>
            <button onClick={resetForm} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <Input
                  label="Job Title"
                  value={currentRole.title || ''}
                  onChange={e => setCurrentRole({ ...currentRole, title: e.target.value })}
                  placeholder="e.g. Senior Frontend Engineer"
                  required
                  className="font-medium"
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Location"
                    value={currentRole.location || ''}
                    onChange={e => setCurrentRole({ ...currentRole, location: e.target.value })}
                    placeholder="e.g. New York, NY"
                  />
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-medium text-gray-700">Work Mode</label>
                    <select
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      value={currentRole.workMode || ''}
                      onChange={e => setCurrentRole({ ...currentRole, workMode: e.target.value as any })}
                    >
                      <option value="">Select Mode</option>
                      <option value="Remote">Remote</option>
                      <option value="On-site">On-site</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Min Exp (Yrs)"
                    type="number"
                    min="0"
                    value={currentRole.minExperience || ''}
                    onChange={e => setCurrentRole({ ...currentRole, minExperience: Number(e.target.value) })}
                    required
                  />
                  <Input
                    label="Salary Range"
                    value={currentRole.salaryRange || ''}
                    onChange={e => setCurrentRole({ ...currentRole, salaryRange: e.target.value })}
                    placeholder="e.g. $100k - $140k"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <TextArea
                  label="Required Skills (Keywords)"
                  value={currentRole.requiredSkills || ''}
                  onChange={e => setCurrentRole({ ...currentRole, requiredSkills: e.target.value })}
                  placeholder="e.g. React, TypeScript, Node.js, SQL"
                  rows={3}
                  required
                  className="font-mono text-sm"
                />
                <TextArea
                  label="Custom Screening Conditions (Optional)"
                  value={currentRole.customConditions || ''}
                  onChange={e => setCurrentRole({ ...currentRole, customConditions: e.target.value })}
                  placeholder="Specific requirements for AI to verify, e.g. 'Must have experience with fintech' or 'Availability to start immediately'."
                  rows={3}
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-gray-100">
              <div className="flex justify-between items-center bg-gray-50 p-2 rounded-t-md border-b border-gray-200">
                <label className="block text-sm font-medium text-gray-700">Detailed Job Description</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateDescription}
                  disabled={isGenerating}
                  className="text-purple-600 border-purple-200 hover:bg-purple-50 h-8 text-xs"
                >
                  <Sparkles className={`w-3 h-3 mr-1.5 ${isGenerating ? 'animate-spin' : ''}`} />
                  {isGenerating ? 'AI Generating...' : 'Generate with AI'}
                </Button>
              </div>
              <div className="relative">
                <TextArea
                  value={currentRole.description || ''}
                  onChange={e => setCurrentRole({ ...currentRole, description: e.target.value })}
                  placeholder="Full job description goes here... Use the AI button to generate one based on title and skills."
                  rows={8}
                  className="text-sm font-light text-gray-600 rounded-t-none border-t-0"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={resetForm}>Cancel</Button>
              <Button type="submit" className="px-8 bg-blue-600 hover:bg-blue-700">
                <Save className="w-4 h-4 mr-2" /> Save Role
              </Button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {roles.length === 0 && !isEditing ? (
          <div className="col-span-2 text-center py-16 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
            <Briefcase className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <p className="text-lg font-medium text-gray-500">No job roles defined yet.</p>
            <p className="text-sm">Create your first job role to start screening candidates.</p>
          </div>
        ) : (
          roles.map((role, idx) => (
            <div key={role.id} className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow group relative flex flex-col h-full animate-in fade-in duration-500" style={{ animationDelay: `${idx * 100}ms` }}>
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1 pr-8">
                  <h4 className="font-bold text-gray-900 text-lg group-hover:text-blue-600 transition-colors">{role.title}</h4>
                  <div className="flex flex-wrap gap-2 mt-2 text-sm text-gray-500">
                    {role.location && (
                      <span className="flex items-center bg-gray-100/80 px-2 py-0.5 rounded text-[11px] font-medium border border-gray-200">
                        <MapPin className="w-3 h-3 mr-1 text-gray-400" /> {role.location}
                      </span>
                    )}
                    {role.workMode && (
                      <span className="flex items-center bg-gray-100/80 px-2 py-0.5 rounded text-[11px] font-medium border border-gray-200">
                        <Building className="w-3 h-3 mr-1 text-gray-400" /> {role.workMode}
                      </span>
                    )}
                    {role.salaryRange && (
                      <span className="flex items-center bg-green-50/80 text-green-700 px-2 py-0.5 rounded text-[11px] font-medium border border-green-100">
                        <DollarSign className="w-3 h-3 mr-1" /> {role.salaryRange}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity bg-white shadow-sm p-1 rounded-full border border-gray-100">
                  <button
                    onClick={() => { setCurrentRole(role); setIsEditing(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(role.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-auto pt-4 space-y-3">
                <div className="bg-gray-50/80 p-3 rounded-lg border border-gray-100/50">
                  <div className="text-[10px] uppercase font-bold text-gray-400 mb-1 tracking-wider">Target Skills</div>
                  <p className="text-sm text-gray-700 line-clamp-2 leading-relaxed">{role.requiredSkills}</p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-100">
                  <span>Min. {role.minExperience} yrs Experience</span>
                  <span>Created {new Date(role.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};