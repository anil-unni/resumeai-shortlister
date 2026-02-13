import React, { useState, useEffect } from 'react';
import { Save, CheckCircle, AlertCircle } from 'lucide-react';
import { getSettings, saveSettings } from '../services/storage';
import { validateApiKey } from '../services/gemini';
import { Button, Input } from '../components/ui';
import { AppSettings } from '../types';

export const Settings: React.FC = () => {
  const [apiKey, setApiKey] = useState('');
  const [status, setStatus] = useState<'idle' | 'validating' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const settings = getSettings();
    if (settings.apiKey) {
      setApiKey(settings.apiKey);
    }
  }, []);

  const handleSave = async () => {
    setStatus('validating');
    setMessage('Validating API Key...');

    const isValid = await validateApiKey(apiKey);

    if (isValid) {
      const newSettings: AppSettings = { apiKey };
      saveSettings(newSettings);
      setStatus('success');
      setMessage('API Key saved successfully!');
      setTimeout(() => setStatus('idle'), 3000);
    } else {
      setStatus('error');
      setMessage('Invalid API Key. Please check and try again.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-200 pb-4">
        <h3 className="text-lg font-medium leading-6 text-gray-900">Gemini API Configuration</h3>
        <p className="mt-1 text-sm text-gray-500">
          This application requires a Google Gemini API key to process resumes. The key is stored locally in your browser.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-y-6 sm:grid-cols-6">
        <div className="sm:col-span-4">
          <label htmlFor="api_key" className="block text-sm font-medium text-gray-700">
            API Key
          </label>
          <div className="mt-2 flex rounded-md shadow-sm gap-2">
            <div className="relative flex-grow focus-within:z-10">
              <input
                type="password"
                name="api_key"
                id="api_key"
                className="block w-full rounded-md border-gray-300 px-4 py-2 text-gray-900 focus:border-blue-500 focus:ring-blue-500 sm:text-sm border shadow-sm"
                placeholder="AIza..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
            <Button onClick={handleSave} isLoading={status === 'validating'}>
              <Save className="w-4 h-4 mr-2" />
              Save Key
            </Button>
          </div>
          <p className="mt-2 text-sm text-gray-500">
            Don't have a key? <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-500">Get one here</a>.
          </p>
        </div>
      </div>

      {status === 'success' && (
        <div className="rounded-md bg-green-50 p-4 animate-fade-in">
          <div className="flex">
            <div className="flex-shrink-0">
              <CheckCircle className="h-5 w-5 text-green-400" aria-hidden="true" />
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-green-800">{message}</p>
            </div>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="rounded-md bg-red-50 p-4 animate-fade-in">
          <div className="flex">
            <div className="flex-shrink-0">
              <AlertCircle className="h-5 w-5 text-red-400" aria-hidden="true" />
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-red-800">{message}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};