import React, { useState, useEffect } from 'react';
import { Settings, Briefcase, FileText, Sparkles, Menu, X, Github } from 'lucide-react';
import { JobRoles } from './pages/JobRoles';
import { Shortlister } from './pages/Shortlister';
import { Settings as SettingsPage } from './pages/Settings';
import { getSettings } from './services/storage';

type View = 'roles' | 'shortlist' | 'settings';

function App() {
  const [currentView, setCurrentView] = useState<View>('shortlist');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);

  useEffect(() => {
    const settings = getSettings();
    if (settings.apiKey) {
      setHasApiKey(true);
    } else {
      setCurrentView('settings');
    }
  }, []);

  const NavLink = ({ view, label, icon: Icon }: { view: View; label: string; icon: React.ElementType }) => (
    <button
      onClick={() => {
        setCurrentView(view);
        setIsMobileMenuOpen(false);
      }}
      className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
        currentView === view
          ? 'text-blue-600 bg-blue-50'
          : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
      }`}
    >
      <Icon className="w-4 h-4 mr-2" />
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-gray-900">
      {/* Top Navigation Bar */}
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-50 h-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
          <div className="flex justify-between h-full items-center">
            <div className="flex items-center">
              <div className="flex-shrink-0 flex items-center cursor-pointer" onClick={() => setCurrentView('shortlist')}>
                <span className="font-bold text-lg tracking-tight text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  ResumeAI
                </span>
              </div>
              
              <div className="hidden md:ml-8 md:flex md:space-x-4">
                <NavLink view="shortlist" label="Shortlist" icon={FileText} />
                <NavLink view="roles" label="Job Roles" icon={Briefcase} />
                <NavLink view="settings" label="Settings" icon={Settings} />
              </div>
            </div>

            <div className="hidden md:flex items-center">
               <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${hasApiKey ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                  {hasApiKey ? 'API Ready' : 'API Missing'}
               </span>
            </div>

            <div className="flex items-center md:hidden">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-1 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100"
              >
                {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200 bg-white">
            <div className="pt-2 pb-3 space-y-1 px-4 shadow-lg">
              <NavLink view="shortlist" label="Shortlist" icon={FileText} />
              <NavLink view="roles" label="Job Roles" icon={Briefcase} />
              <NavLink view="settings" label="Settings" icon={Settings} />
            </div>
          </div>
        )}
      </nav>

      {/* Main Content Area */}
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 min-h-[600px]">
            {currentView === 'settings' && <SettingsPage />}
            {currentView === 'roles' && <JobRoles />}
            {currentView === 'shortlist' && <Shortlister />}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center text-sm text-gray-500">
          <p>
            &copy; Created by <a href="https://anil-unni-github-io-git-main-anil-unnis-projects.vercel.app/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">anilunni</a>
          </p>
          <div className="flex space-x-4 mt-2 md:mt-0">
             <span>v1.0.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;