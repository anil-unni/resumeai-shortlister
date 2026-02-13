import { JobRole, CandidateAnalysis, CandidateStatus } from "../types";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

const candidateSchema = {
    // Simplified schema for prompt injection as Groq might not support structured output schema object directly in some modes, 
    // but we will ask for JSON.
    name: "Candidate's full name",
    gender: "Male/Female/Other",
    email: "Email address",
    contact: "Phone number",
    linkedin: "LinkedIn URL",
    socialLinks: ["GitHub", "Portfolio", "etc"],
    location: "Current location",
    currentCompany: "Current company",
    currentDesignation: "Current role",
    education: "Highest degree",
    projects: [{ name: "Project Name", description: "Brief description" }],
    experienceSummary: "50-word summary",
    yearsOfExperience: 0,
    skills: ["Skill 1", "Skill 2"],
    remarks: "Reasoning for status",
    score: 0,
    status: "Selected | Waitlist | Rejected"
};

export const validateGroqApiKey = async (apiKey: string): Promise<boolean> => {
    if (!apiKey) return false;
    try {
        const response = await fetch(GROQ_API_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "llama3-8b-8192", // Fast, cheap model for validation
                messages: [{ role: "user", content: "Test" }],
            }),
        });
        return response.ok;
    } catch (e) {
        console.error("Groq Validation Error:", e);
        return false;
    }
};

export const analyzeResumeWithGroq = async (
    resumeText: string,
    jobRole: JobRole,
    apiKey: string,
    model: string
): Promise<CandidateAnalysis> => {
    if (!apiKey) throw new Error("Groq API Key is missing.");

    const prompt = `
    You are an expert HR Recruiter. Evaluate this resume against the job role.
    
    Job Title: ${jobRole.title}
    Required Skills: ${jobRole.requiredSkills}
    Min Experience: ${jobRole.minExperience} years
    Conditions: ${jobRole.customConditions}
    
    Resume Text:
    ${resumeText.slice(0, 25000)}
    
    Output strictly valid JSON matching this structure:
    ${JSON.stringify(candidateSchema, null, 2)}
    
    Ensure 'status' is exactly one of: Selected, Waitlist, Rejected.
    Be strict about experience.
  `;

    try {
        const response = await fetch(GROQ_API_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    {
                        role: "system",
                        content: "You are a helpful assistant that outputs only valid JSON. Do not include markdown formatting like ```json."
                    },
                    { role: "user", content: prompt }
                ],
                response_format: { type: "json_object" },
                temperature: 0.1,
            }),
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(`Groq API Error: ${err.error?.message || response.statusText}`);
        }

        const data = await response.json();
        const content = data.choices[0]?.message?.content;

        if (!content) throw new Error("No content received from Groq.");

        return JSON.parse(content) as CandidateAnalysis;

    } catch (error) {
        console.error("Groq Analysis Failed:", error);
        throw error;
    }
};
