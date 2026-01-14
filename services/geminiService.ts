
import { GoogleGenAI, Type } from "@google/genai";
import { RecitationResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeRecitation = async (
  audioBase64: string,
  referenceText: string
): Promise<RecitationResult> => {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    You are an expert Quranic memorization assistant. 
    Your task is to listen to the provided audio (speech-to-text is handled by you internally) 
    and compare the recitation against the provided reference Quranic text.
    
    Reference Text: "${referenceText}"
    
    Analyze word by word.
    1. Identify correct words.
    2. Identify incorrect words (wrong pronunciation or different word).
    3. Identify missing words.
    
    Calculate an accuracy percentage (0-100).
    Provide a brief, encouraging feedback in Arabic.
    
    Return the result strictly in JSON format matching this schema:
    {
      "accuracy": number,
      "analysis": [
        { "text": string, "status": "correct" | "incorrect" | "missing", "expected": string (if incorrect) }
      ],
      "feedback": string
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          parts: [
            { text: systemInstruction },
            {
              inlineData: {
                mimeType: "audio/webm",
                data: audioBase64
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            accuracy: { type: Type.NUMBER },
            analysis: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  status: { type: Type.STRING },
                  expected: { type: Type.STRING }
                },
                required: ["text", "status"]
              }
            },
            feedback: { type: Type.STRING }
          },
          required: ["accuracy", "analysis", "feedback"]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    return result as RecitationResult;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw new Error("Failed to analyze recitation. Please try again.");
  }
};
