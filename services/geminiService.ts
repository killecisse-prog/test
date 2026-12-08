import { GoogleGenAI } from "@google/genai";
import { DailyMetric } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateDataInsights = async (data: DailyMetric[], selectedMetrics: string[]): Promise<string> => {
  try {
    const dataSummary = JSON.stringify(data.slice(0, 10)); // Limit context to first 10 rows for brevity in demo
    
    const prompt = `
      Act as a senior financial data analyst. 
      Analyze the following dataset representing inventory/financial flow over a period of time.
      
      Focus specifically on these metrics: ${selectedMetrics.join(', ')}.
      
      Data (JSON sample):
      ${dataSummary}
      
      Please provide:
      1. A brief summary of the trend.
      2. Any significant anomalies (spikes, drops, or zero periods).
      3. A potential business explanation for the movement seen in 'End of period' vs 'Inbound'/'Outbound'.
      
      Format the response in clean Markdown. Keep it concise (under 200 words).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return response.text || "No insights generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Unable to generate insights at this time. Please check your API key configuration.";
  }
};
