import { JobRole, CandidateAnalysis, AppSettings } from "../types";
import { analyzeResume as analyzeGemini } from "./gemini";
import { analyzeResumeWithGroq } from "./groq";

export const analyzeResumeUnified = async (
    resumeText: string,
    jobRole: JobRole,
    settings: AppSettings
): Promise<CandidateAnalysis> => {
    const { provider, apiKey, groqApiKey, model } = settings;

    if (provider === 'groq') {
        if (!groqApiKey) throw new Error("Groq API Key is not configured.");
        // For Groq, 'model' in settings might be set to a gemini model by default storage init if not updated.
        // Ideally we ensure model is valid for provider.
        // If the model string starts with 'gemini', we should fallback to a default groq model or use the stored model if it is a groq model.
        // But better to just trust the settings.Settings UI will handle model selection.
        // If model is 'gemini-1.5-flash' but provider is 'groq', we need a fallback.

        let targetModel = model;
        if (targetModel.startsWith('gemini')) {
            targetModel = 'llama-3.3-70b-versatile'; // Default fallback
        }

        return analyzeResumeWithGroq(resumeText, jobRole, groqApiKey, targetModel);
    } else {
        // Default to Gemini
        return analyzeGemini(resumeText, jobRole, apiKey, model);
    }
};
