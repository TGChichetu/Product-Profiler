import { GoogleGenAI, Modality } from "@google/genai";
import { GroundingChunk } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

/**
 * Step 1: Analyze the image to identify the product.
 * Uses gemini-3-pro-preview for high-fidelity image understanding.
 */
export const identifyProduct = async (base64Image: string, mimeType: string): Promise<{ name: string; description: string }> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Image
            }
          },
          {
            text: "Identify this product specifically. Return the product name on the first line, and a single short sentence describing it on the second line. Do not add markdown formatting."
          }
        ]
      }
    });

    const text = response.text || "";
    const lines = text.split('\n').filter(line => line.trim() !== '');
    return {
      name: lines[0] || "Unknown Product",
      description: lines[1] || "Could not identify product details."
    };
  } catch (error) {
    console.error("Error identifying product:", error);
    throw new Error("Failed to identify product.");
  }
};

/**
 * Step 2: Get detailed info using Google Search Grounding.
 * Uses gemini-2.5-flash for speed + googleSearch tool.
 */
export const searchProductDetails = async (productName: string): Promise<{ text: string; sources: GroundingChunk[] }> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Find detailed up-to-date information about "${productName}". 
      Include:
      1. The Manufacturer
      2. Current estimated price range
      3. Key features
      4. A brief usage guide or review summary.
      
      Keep the response concise and formatted in Markdown.`,
      config: {
        tools: [{ googleSearch: {} }]
      }
    });

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    // Filter chunks to only include web sources with URIs
    const validSources = groundingChunks.filter((chunk: any) => chunk.web && chunk.web.uri) as GroundingChunk[];

    return {
      text: response.text || "No details found.",
      sources: validSources
    };
  } catch (error) {
    console.error("Error searching product details:", error);
    throw new Error("Failed to fetch product details.");
  }
};

/**
 * Step 3: Generate narrated audio summary.
 * Uses gemini-2.5-flash-preview-tts.
 */
export const generateNarration = async (textToRead: string): Promise<string> => {
  try {
    // We summarize the text for audio so it's not too long
    const prompt = `Create a friendly, energetic, 30-second audio script summarizing this product information for a potential buyer. Do not read list formatting, just speak naturally: \n\n ${textToRead}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Fenrir' }, // Deep, engaging voice
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("No audio data returned");
    }
    return base64Audio;

  } catch (error) {
    console.error("Error generating speech:", error);
    throw new Error("Failed to generate narration.");
  }
};
