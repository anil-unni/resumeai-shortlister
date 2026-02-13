import React, { useState, useEffect, useRef } from 'react';
import { Upload, Download, Play, Trash2, Search, Filter, Save, ChevronUp, ChevronDown, ArrowUpDown, Calendar, Mail, Phone, FileUp, Layers, FileText, MapPin, Briefcase, GraduationCap, Linkedin, RefreshCw, Settings2, Globe, User } from 'lucide-react';
import * as XLSX from 'xlsx';
import { AppSettings, JobRole, Candidate } from '../types';
import { getJobRoles, getSettings, updateJobRole } from '../services/storage';
import { extractTextFromPDF } from '../services/pdf';
import { analyzeResumeUnified } from '../services/ai';
import { Button, Badge, Input, TextArea } from '../components/ui';

export const Shortlister: React.FC = () => {
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [editingRole, setEditingRole] = useState<JobRole | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showJobDetails, setShowJobDetails] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Provider Selection State (defaults to settings, but user can toggle)
  const [tempProvider, setTempProvider] = useState<'gemini' | 'groq'>('gemini');

  useEffect(() => {
    const settings = getSettings();
    if (settings.provider) {
      setTempProvider(settings.provider);
    }
  }, []);

  // Filters & Sorting State
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'score', direction: 'desc' });

  useEffect(() => {
    setRoles(getJobRoles());
  }, []);

  useEffect(() => {
    if (selectedRoleId) {
      const role = roles.find(r => r.id === selectedRoleId);
      setEditingRole(role ? { ...role } : null);
      setShowJobDetails(false);
    } else {
      setEditingRole(null);
      setShowJobDetails(false);
    }
  }, [selectedRoleId, roles]);

  const handleRoleUpdate = () => {
    if (editingRole) {
      updateJobRole(editingRole);
      setRoles(prev => prev.map(r => r.id === editingRole.id ? editingRole : r));
      alert('Job role updated successfully!');
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || !selectedRoleId) return;

    const filesArray = Array.from(files) as File[];

    for (const file of filesArray) {
      const id = crypto.randomUUID();
      const candidatePlaceholder: Candidate = {
        id,
        fileName: file.name,
        jobRoleId: selectedRoleId,
        analysis: null,
        isProcessing: true,
        uploadedAt: Date.now()
      };

      setCandidates(prev => [...prev, candidatePlaceholder]);

      try {
        const text = await extractTextFromPDF(file);
        setCandidates(prev => prev.map(c =>
          c.id === id ? { ...c, rawText: text, isProcessing: false } : c
        ));
      } catch (error) {
        setCandidates(prev => prev.map(c =>
          c.id === id ? { ...c, error: "PDF Parsing Failed", isProcessing: false } : c
        ));
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleProcess = async (forceReprocess: boolean = false) => {
    const settings = getSettings();
    const role = editingRole || roles.find(r => r.id === selectedRoleId);

    if (!role || !settings.apiKey) {
      alert("Please select a role and ensure API Key is set in Settings.");
      return;
    }

    const candidatesToProcess = forceReprocess
      ? candidates.filter(c => !c.error && c.rawText)
      : candidates.filter(c => !c.analysis && !c.error && c.rawText);

    if (candidatesToProcess.length === 0) {
      alert("No candidates available to process.");
      return;
    }

    if (forceReprocess && !confirm(`This will re-analyze ${candidatesToProcess.length} candidates with the latest job criteria. Continue?`)) {
      return;
    }

    setIsProcessing(true);
    let counter = 0;

    for (const candidate of candidatesToProcess) {
      counter++;
      let success = false;
      let retries = 3;

      while (!success && retries > 0) {
        setCandidates(prev => prev.map(c => c.id === candidate.id ? { ...c, isProcessing: true } : c));
        setStatusMessage(`Processing ${counter}/${candidatesToProcess.length}: ${candidate.fileName}`);

        try {
          // Add a 2s delay before each call to respect rate limits proactively
          if (counter > 1) await new Promise(r => setTimeout(r, 2000));

          const activeSettings = { ...settings, provider: tempProvider };


          // Robust Model Fallback Logic
          if (activeSettings.provider === 'groq') {
            // If model is legacy/deprecated or from Gemini, switch to latest Llama 3.3
            if (activeSettings.model.startsWith('gemini') ||
              activeSettings.model.includes('llama3-') || // Catches llama3-70b-8192
              activeSettings.model.includes('mixtral') && !activeSettings.model.includes('8x7b')) {

              activeSettings.model = 'llama-3.3-70b-versatile';
            }
          } else if (activeSettings.provider === 'gemini' && !activeSettings.model.startsWith('gemini')) {
            activeSettings.model = 'gemini-1.5-flash';
          }

          await processCandidateAI(candidate, role, activeSettings);
          success = true;
        } catch (error: any) {
          const errMsg = error.message || JSON.stringify(error);

          // Check for Quota Exceeded / Rate Limit errors
          if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('RESOURCE_EXHAUSTED')) {
            const waitTimeMatch = errMsg.match(/retry in ([\d.]+)s/);
            const waitSeconds = waitTimeMatch ? parseFloat(waitTimeMatch[1]) : 60;

            setStatusMessage(`Rate limit reached. Pausing for ${Math.ceil(waitSeconds)}s before retrying...`);
            await new Promise(r => setTimeout(r, (waitSeconds + 2) * 1000)); // Wait + buffer
            retries--;
            // Don't reduce retries too aggressively on rate limits if we waited? 
            // Actually, let's just retry.
          } else {
            console.error("Processing error:", error);
            retries = 0; // Other errors, don't retry
          }
        }
      }
    }

    setIsProcessing(false);
    setStatusMessage('');
  };

  const processCandidateAI = async (candidate: Candidate, role: JobRole, settings: AppSettings) => {
    if (!candidate.rawText) return;
    try {
      const analysis = await analyzeResumeUnified(candidate.rawText, role, settings);
      setCandidates(prev => prev.map(c =>
        c.id === candidate.id ? { ...c, analysis, isProcessing: false } : c
      ));
    } catch (error) {
      setCandidates(prev => prev.map(c =>
        c.id === candidate.id ? { ...c, error: (error as Error).message, isProcessing: false } : c
      ));
    }
  };

  const handleDeleteCandidate = (id: string) => {
    if (window.confirm("Are you sure you want to delete this candidate?")) {
      setCandidates(prev => prev.filter(c => c.id !== id));
    }
  };

  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to clear all candidates? This action cannot be undone.")) {
      setCandidates([]);
    }
  };

  const exportToExcel = () => {
    if (candidates.length === 0) return;
    const data = candidates.map(c => ({
      'File Name': c.fileName,
      'Uploaded At': new Date(c.uploadedAt).toLocaleDateString(),
      'Status': c.analysis?.status || 'Pending',
      'Score': c.analysis?.score ?? 0,
      'Name': c.analysis?.name || '-',
      'Gender': c.analysis?.gender || '-',
      'Email': c.analysis?.email || '-',
      'Phone': c.analysis?.contact || '-',
      'LinkedIn': c.analysis?.linkedin || '-',
      'Social Links': c.analysis?.socialLinks ? c.analysis.socialLinks.join(', ') : '-',
      'Location': c.analysis?.location || '-',
      'Current Company': c.analysis?.currentCompany || '-',
      'Designation': c.analysis?.currentDesignation || '-',
      'Education': c.analysis?.education || '-',
      'Experience (Yrs)': c.analysis?.yearsOfExperience || 0,
      'Experience Summary': c.analysis?.experienceSummary || '-',
      'Skills': c.analysis?.skills ? c.analysis.skills.join(', ') : '-',
      'Key Projects': c.analysis?.projects ? c.analysis.projects.map(p => p.name).join(', ') : '-',
      'Remarks': c.analysis?.remarks || c.error || '-',
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lib = XLSX as any;
    const utils = lib.utils || lib.default?.utils;
    const writeFile = lib.writeFile || lib.default?.writeFile;
    if (utils && writeFile) {
      const ws = utils.json_to_sheet(data);
      const wb = utils.book_new();
      utils.book_append_sheet(wb, ws, "Shortlist");
      writeFile(wb, `Shortlist_${new Date().toISOString().slice(0, 10)}.xlsx`);
    }
  };

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current.key === key && current.direction === 'desc' ? 'asc' : 'desc',
    }));
  };

  // Filter & Sort Logic
  const filteredCandidates = candidates
    .filter(c => {
      // 1. Filter by Status
      if (statusFilter !== 'All') {
        if (statusFilter === 'Pending' && c.analysis) return false;
        if (statusFilter !== 'Pending' && c.analysis?.status !== statusFilter) return false;
      }
      // 2. Filter by Search Term
      if (searchTerm) {
        const lowerSearch = searchTerm.toLowerCase();
        const valueMatches = (val?: string) => val?.toLowerCase().includes(lowerSearch);

        if (
          !valueMatches(c.analysis?.name) &&
          !valueMatches(c.fileName) &&
          !valueMatches(c.analysis?.email) &&
          !valueMatches(c.analysis?.location) &&
          !valueMatches(c.analysis?.currentCompany) &&
          !valueMatches(c.analysis?.gender) &&
          !c.analysis?.skills?.some(s => s.toLowerCase().includes(lowerSearch)) &&
          !c.analysis?.projects?.some(p => p.name.toLowerCase().includes(lowerSearch))
        ) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const { key, direction } = sortConfig;
      let comparison = 0;

      switch (key) {
        case 'score':
          comparison = (a.analysis?.score || 0) - (b.analysis?.score || 0);
          break;
        case 'experience':
          comparison = (a.analysis?.yearsOfExperience || 0) - (b.analysis?.yearsOfExperience || 0);
          break;
        case 'name':
          comparison = (a.analysis?.name || a.fileName).localeCompare(b.analysis?.name || b.fileName);
          break;
        case 'status':
          comparison = (a.analysis?.status || 'Pending').localeCompare(b.analysis?.status || 'Pending');
          break;
        case 'date':
          comparison = a.uploadedAt - b.uploadedAt;
          break;
        case 'gender':
          comparison = (a.analysis?.gender || '').localeCompare(b.analysis?.gender || '');
          break;
        case 'location':
          comparison = (a.analysis?.location || '').localeCompare(b.analysis?.location || '');
          break;
        default:
          comparison = 0;
      }

      return direction === 'asc' ? comparison : -comparison;
    });

  const pendingCount = candidates.filter(c => !c.analysis && !c.error && !c.isProcessing && c.rawText).length;

  return (
    <div className="space-y-6 pb-20">
      {/* 1. Minimal Campaign Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-col md:flex-row gap-4 justify-between items-center sticky top-0 z-10 transition-all">
        <div className="flex items-center gap-4 w-full md:w-auto flex-1">
          <div className="bg-blue-100 p-2 rounded-lg">
            <Layers className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1">
            <select
              className="w-full md:max-w-xs px-3 py-2 bg-transparent font-semibold text-gray-800 border-none focus:ring-0 cursor-pointer hover:bg-gray-50 rounded transition-colors text-lg p-0"
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
            >
              <option value="">Select Job Role...</option>
              {roles.map(role => (
                <option key={role.id} value={role.id}>{role.title}</option>
              ))}
            </select>
            <div className="text-xs text-gray-500 mt-0.5 flex gap-2">
              {selectedRoleId ? (
                <button onClick={() => setShowJobDetails(!showJobDetails)} className="hover:text-blue-600 border-b border-dashed border-gray-300 hover:border-blue-600 transition-colors">
                  {showJobDetails ? 'Hide Criteria' : 'View & Edit Criteria'}
                </button>
              ) : 'Start by selecting a role'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <input
            type="file"
            ref={fileInputRef}
            multiple
            accept=".pdf"
            className="hidden"
            onChange={handleFileUpload}
            id="header-upload"
            disabled={!selectedRoleId}
          />
          {selectedRoleId && (
            <>
              <Button
                variant="secondary"
                onClick={() => document.getElementById('header-upload')?.click()}
                className="whitespace-nowrap"
              >
                <Upload className="w-4 h-4 mr-2" /> Upload Resumes
              </Button>
              <div className="h-8 w-px bg-gray-200 mx-1"></div>

              {/* Provider Selection Toggle */}
              <div className="flex bg-gray-100 rounded-lg p-1 border border-gray-200">
                <button
                  onClick={() => setTempProvider('gemini')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${tempProvider === 'gemini' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Gemini
                </button>
                <button
                  onClick={() => setTempProvider('groq')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${tempProvider === 'groq' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Groq
                </button>
              </div>

              <Button
                onClick={() => handleProcess(false)}
                disabled={isProcessing || pendingCount === 0}
                className={`whitespace-nowrap transition-all ${tempProvider === 'groq' ? 'bg-orange-600 hover:bg-orange-700 text-white' : ''}`}
              >
                {isProcessing ? <Play className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
                {isProcessing ? (statusMessage || 'Processing...') : `Process (${pendingCount})`}
              </Button>
              <Button
                variant="outline"
                onClick={() => handleProcess(true)}
                disabled={isProcessing || candidates.length === 0}
                className="whitespace-nowrap text-gray-600"
                title="Reprocess all candidates with current criteria"
              >
                <RefreshCw className={`w-4 h-4 ${isProcessing ? 'animate-spin' : ''}`} />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Expanded Job Criteria Panel */}
      {showJobDetails && editingRole && (
        <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-md animate-in slide-in-from-top-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
              <Settings2 className="w-4 h-4" /> Calibration Settings
            </h3>
            <Button size="sm" onClick={handleRoleUpdate} className="h-8">
              <Save className="w-3 h-3 mr-1" /> Save Changes
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="md:col-span-3 space-y-4">
              <TextArea
                label="Required Skills Keywords"
                value={editingRole.requiredSkills}
                onChange={(e) => setEditingRole({ ...editingRole, requiredSkills: e.target.value })}
                rows={2}
                className="text-sm"
              />
              <TextArea
                label="Custom Screening Conditions"
                value={editingRole.customConditions}
                onChange={(e) => setEditingRole({ ...editingRole, customConditions: e.target.value })}
                rows={2}
                className="text-sm"
              />
            </div>
            <div className="space-y-4">
              <Input
                label="Min. Experience (Yrs)"
                type="number"
                value={editingRole.minExperience}
                onChange={(e) => setEditingRole({ ...editingRole, minExperience: Number(e.target.value) })}
              />
              <div className="p-3 bg-blue-50 rounded-md text-xs text-blue-700">
                <strong>Tip:</strong> Being specific in "Custom Conditions" improves the AI's scoring accuracy significantly.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Results Section */}
      {candidates.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden min-h-[500px]">
          {/* Toolbar */}
          <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row gap-4 justify-between bg-gray-50/50">
            <div className="relative flex-1 max-w-lg">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search candidates, projects, skills, locations..."
                className="pl-9 pr-4 py-2 w-full bg-white border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <div className="relative">
                <Filter className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <select
                  className="pl-9 pr-8 py-2 border border-gray-300 rounded-md text-sm bg-white appearance-none focus:ring-1 focus:ring-blue-500"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="All">All Status</option>
                  <option value="Selected">Selected</option>
                  <option value="Waitlist">Waitlist</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
              <Button variant="outline" onClick={exportToExcel} className="bg-white">
                <Download className="w-4 h-4" />
              </Button>
              <Button variant="danger" onClick={handleClearAll}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-gray-700 font-semibold border-b border-gray-200">
                <tr>
                  {[
                    { key: 'score', label: 'Score', width: 'w-16' },
                    { key: 'status', label: 'Status', width: 'w-24' },
                    { key: 'name', label: 'Candidate', width: 'min-w-[200px]' },
                    { key: 'gender', label: 'Gender', width: 'w-20' },
                    { key: 'currentRole', label: 'Current Role', width: 'w-32' },
                    { key: 'experience', label: 'Exp.', width: 'w-20' },
                    { key: 'education', label: 'Education', width: 'w-32' },
                    { key: 'skills', label: 'Skills & Projects', width: 'min-w-[200px]' },
                    { key: 'remarks', label: 'AI Remarks', width: 'min-w-[200px]' },
                    { key: 'location', label: 'Location', width: 'w-24' },
                  ].map(({ key, label, width }) => (
                    <th
                      key={key}
                      onClick={() => handleSort(key)}
                      className={`px-4 py-3 text-left cursor-pointer hover:bg-gray-100 transition-colors ${width}`}
                    >
                      <div className="flex items-center gap-1">
                        {label}
                        {sortConfig.key === key ? (
                          sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-gray-400 opacity-50" />
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right sticky right-0 bg-gray-50">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredCandidates.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-6 py-12 text-center text-gray-500">
                      No candidates found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filteredCandidates.map((c) => (
                    <tr key={c.id} className="hover:bg-blue-50/30 transition-colors group">
                      <td className="px-4 py-3 align-top">
                        {c.analysis ? (
                          <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full font-bold text-xs ring-1 ring-inset
                              ${(c.analysis.score) >= 80 ? 'bg-green-50 text-green-700 ring-green-600/20' :
                              (c.analysis.score) >= 60 ? 'bg-yellow-50 text-yellow-700 ring-yellow-600/20' :
                                'bg-red-50 text-red-700 ring-red-600/20'}
                            `}>
                            {c.analysis.score}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {c.isProcessing ? (
                          <span className="text-xs text-blue-600 animate-pulse font-medium">Analyzing...</span>
                        ) : c.error ? (
                          <span className="text-xs text-red-500 font-medium">Error</span>
                        ) : c.analysis ? (
                          <Badge status={c.analysis.status} />
                        ) : (
                          <span className="text-xs text-gray-400">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-gray-900">{c.analysis?.name || c.fileName}</div>
                        <div className="text-xs text-gray-500 mt-0.5 space-y-0.5">
                          {c.analysis?.email && <div className="flex items-center"><Mail className="w-3 h-3 mr-1 opacity-60" />{c.analysis.email}</div>}
                          {c.analysis?.contact && <div className="flex items-center"><Phone className="w-3 h-3 mr-1 opacity-60" />{c.analysis.contact}</div>}
                          <div className="flex gap-2 mt-1">
                            {c.analysis?.linkedin && (
                              <a href={c.analysis.linkedin} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800" title="LinkedIn">
                                <Linkedin className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {c.analysis?.socialLinks?.map((link, idx) => (
                              <a key={idx} href={link} target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-gray-800" title="Social Link">
                                <Globe className="w-3.5 h-3.5" />
                              </a>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-xs text-gray-600 capitalize">
                        {c.analysis?.gender || '-'}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="text-gray-900 font-medium text-xs">{c.analysis?.currentDesignation || '-'}</div>
                        <div className="text-gray-500 text-xs truncate max-w-[120px]" title={c.analysis?.currentCompany}>{c.analysis?.currentCompany}</div>
                      </td>
                      <td className="px-4 py-3 align-top text-gray-600">
                        {c.analysis ? `${c.analysis.yearsOfExperience}y` : '-'}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-start gap-1.5">
                          <GraduationCap className="w-3 h-3 text-gray-400 mt-0.5 flex-shrink-0" />
                          <span className="text-xs text-gray-700 leading-tight">{c.analysis?.education || '-'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-col gap-2">
                          <div className="flex flex-wrap gap-1">
                            {c.analysis?.skills.slice(0, 4).map((skill, i) => (
                              <span key={i} className="px-1.5 py-0.5 rounded text-[10px] uppercase font-medium bg-gray-100 text-gray-600 border border-gray-200">
                                {skill}
                              </span>
                            ))}
                            {(c.analysis?.skills.length || 0) > 4 && (
                              <span className="text-[10px] text-gray-400 self-center">+{c.analysis!.skills.length - 4}</span>
                            )}
                          </div>
                          {c.analysis?.projects && c.analysis.projects.length > 0 && (
                            <div className="text-[10px] text-gray-500 italic flex items-center gap-1">
                              <Briefcase className="w-3 h-3 text-gray-400" />
                              Proj: {c.analysis.projects.slice(0, 1).map(p => p.name).join(', ')}
                              {c.analysis.projects.length > 1 && ` +${c.analysis.projects.length - 1}`}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-xs text-gray-700">
                        {c.analysis?.remarks ? (
                          <div className="max-w-[200px] whitespace-normal">
                            {c.analysis.remarks}
                          </div>
                        ) : c.error ? (
                          <span className="text-red-500 text-[10px]">{c.error.slice(0, 50)}</span>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {c.analysis?.location && (
                          <div className="flex items-center text-xs text-gray-600">
                            <MapPin className="w-3 h-3 mr-1 text-gray-400" />
                            {c.analysis.location}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-right sticky right-0 bg-white group-hover:bg-blue-50/30">
                        <button
                          onClick={() => handleDeleteCandidate(c.id)}
                          className="text-gray-400 hover:text-red-500 transition-colors p-1"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};