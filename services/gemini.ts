import { GoogleGenAI, Type } from "@google/genai";
import { JobRole, CandidateAnalysis, CandidateStatus } from "../types";

// Schema for the structured output
const candidateSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: "Candidate's full name" },
    gender: { type: Type.STRING, description: "Gender if explicitly stated or inferred (Male/Female/Other)" },
    email: { type: Type.STRING, description: "Candidate's email address" },
    contact: { type: Type.STRING, description: "Candidate's phone number" },
    linkedin: { type: Type.STRING, description: "LinkedIn profile URL" },
    socialLinks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Other social profiles like GitHub, Portfolio, Twitter"
    },
    location: { type: Type.STRING, description: "Current city or location" },
    currentCompany: { type: Type.STRING, description: "Most recent company" },
    currentDesignation: { type: Type.STRING, description: "Most recent job title" },
    education: { type: Type.STRING, description: "Highest degree/qualification" },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING }
        }
      },
      description: "Key projects mentioned in the resume"
    },
    experienceSummary: { type: Type.STRING, description: "Brief summary of work experience (max 50 words)" },
    yearsOfExperience: { type: Type.NUMBER, description: "Total years of professional experience" },
    skills: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "List of extracted technical and soft skills"
    },
    remarks: { type: Type.STRING, description: "AI's reasoning for the selection status" },
    score: { type: Type.NUMBER, description: "Suitability score from 0 to 100" },
    status: {
      type: Type.STRING,
      enum: [CandidateStatus.SELECTED, CandidateStatus.WAITLIST, CandidateStatus.REJECTED],
      description: "Final selection decision"
    },
  },
  required: ["name", "email", "yearsOfExperience", "skills", "score", "status"],
};

export const analyzeResume = async (
  resumeText: string,
  jobRole: JobRole,
  apiKey: string,
  additionalInstructions?: string
): Promise<CandidateAnalysis> => {

  if (!apiKey) {
    throw new Error("API Key is missing. Please configure it in Settings.");
  }

  // NOTE: User requested feature to update API Key via Settings, overriding strict env var rule for this specific client-side app requirement.
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `
    You are an expert HR Recruiter and Technical Interviewer.
    
    Evaluate the following resume against this Job Role:
    
    Job Title: ${jobRole.title}
    Required Skills: ${jobRole.requiredSkills}
    Minimum Years of Experience: ${jobRole.minExperience}
    Custom Conditions: ${jobRole.customConditions}
    ${additionalInstructions ? `Additional Instructions: ${additionalInstructions}` : ''}
    
    RESUME TEXT:
    ${resumeText.slice(0, 20000)} 
    
    Analyze the candidate objectively. Return the response in strictly valid JSON format matching the schema provided.
    Ensure the 'status' is one of: Selected, Waitlist, Rejected.
    Be strict with "Minimum Years of Experience".
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Updated to a currently supported model version
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: candidateSchema,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const analysis = JSON.parse(text) as CandidateAnalysis;
    return analysis;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
};

// ... existing code ...

export const validateApiKey = async (apiKey: string): Promise<boolean> => {
  try {
    const ai = new GoogleGenAI({ apiKey });
    await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Test",
    });
    return true;
  } catch (e) {
    console.error("Validation failed", e);
    return false;
  }
};

export const generateJobDescription = async (
  title: string,
  skills: string,
  apiKey: string
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is missing");

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `
    Write a professional and attractive Job Description for the role of "${title}".
    
    Required Skills/Tech Stack: ${skills}
    
    Structure the JD with:
    1. Role Overview (Exciting intro)
    2. Key Responsibilities (Bullet points)
    3. Requirements (Bullet points, including mentioned skills)
    4. Why Join Us (Perks/Culture placeholder)
    
    Keep it concise but engaging. Use simple formatting (Markdown).
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview", // Updated model
    contents: prompt,
  });

  return response.text || "Failed to generate description.";
};