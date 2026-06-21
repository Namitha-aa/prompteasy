import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { Prompt } from '../db.js';
import auth from '../middleware/auth.js';

const router = express.Router();

// Heuristic fallback prompt optimizer when API key is missing or fails
function mockOptimize(prompt, targetModel = 'General') {
  const cleanPrompt = prompt.trim();
  const sentences = cleanPrompt.split(/[.\n]/).map(s => s.trim()).filter(s => s.length > 0);
  
  let task = "Complete the requested action.";
  let context = "The user has provided raw instructions to be processed.";
  let constraints = ["Process input efficiently", "Avoid extraneous modifications"];
  let outputFormat = "Standard text response";

  // Build high-quality heuristic response based on inputs
  if (sentences.length > 0) {
    task = sentences[0];
  }
  
  if (sentences.length > 1) {
    context = sentences.slice(1, Math.min(3, sentences.length)).join('. ') + '.';
  }
  
  if (sentences.length > 2) {
    const rawConstraints = sentences.slice(2).filter(s => s.toLowerCase().includes('must') || s.toLowerCase().includes('should') || s.toLowerCase().includes('not') || s.toLowerCase().includes('limit') || s.toLowerCase().includes('don\'t'));
    if (rawConstraints.length > 0) {
      constraints = rawConstraints.map(c => c.replace(/^(must|should|please|make sure to)\s+/i, ''));
    }
  }

  // Detect output format requests
  const lowerPrompt = cleanPrompt.toLowerCase();
  if (lowerPrompt.includes('code') || lowerPrompt.includes('script')) {
    outputFormat = "Executable code block (e.g. Python, JS)";
  } else if (lowerPrompt.includes('table')) {
    outputFormat = "Markdown table layout";
  } else if (lowerPrompt.includes('json')) {
    outputFormat = "Structured JSON object";
  } else if (lowerPrompt.includes('list') || lowerPrompt.includes('bullet')) {
    outputFormat = "Unordered bullet list";
  }

  // Model-specific heuristic notes
  let modelNote = "";
  if (targetModel === 'Claude') {
    modelNote = "\n\n*(Note: For Claude, consider wrapping variables or code samples in XML tags like <input_data> or <rules>)*";
  } else if (targetModel === 'ChatGPT') {
    modelNote = "\n\n*(Note: For ChatGPT, specify a clear system role or persona before the task)*";
  }

  return `### Task
${task}

### Context
${context}

### Constraints
${constraints.map(c => `- ${c}`).join('\n')}

### Output Format
${outputFormat}${modelNote}

---
*Optimized locally for **${targetModel}** using PromptEasy Heuristic Rule Engine (GEMINI_API_KEY is not configured)*`;
}

// Submits a prompt, runs AI, saves record
router.post('/optimize', auth, async (req, res) => {
  const { originalPrompt, targetModel = 'General', temperature = 0.2 } = req.body;
  if (!originalPrompt || originalPrompt.trim().length === 0) {
    return res.status(400).json({ success: false, message: 'originalPrompt is required.' });
  }

  const parsedTemp = parseFloat(temperature);
  const validTemp = isNaN(parsedTemp) ? 0.2 : Math.max(0, Math.min(1, parsedTemp));

  try {
    let simplifiedPrompt = '';
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      simplifiedPrompt = mockOptimize(originalPrompt, targetModel);
    } else {
      try {
        const ai = new GoogleGenAI({ apiKey });
        let systemInstruction = `You are PromptEasy, an expert prompt engineering assistant. Your goal is to rewrite the user's messy, long, redundant, or confusing input into an optimized, clean, structured, and highly effective prompt for an AI model.

CRITICAL CONSTRAINTS:
1. Do NOT add new intents, ideas, or requirements that were not present in the user's original request.
2. Do NOT omit any structural constraints or specifications requested by the user.
3. Be highly concise. Remove conversational filler (e.g., "please", "can you", "I was wondering if").
4. If the input contains obvious spelling errors or awkward formatting that obscures meaning, repair it while keeping the original intent.`;

        if (targetModel === 'ChatGPT') {
          systemInstruction += `\n\nTARGET MODEL SPECIFICS (ChatGPT):
- Format the prompt to establish clear context and define a specific role (persona) for ChatGPT.
- Structure it to use markdown formatting (bolding, headers) to improve instruction adherence.
- Suggest defining step-by-step thinking instructions if relevant.`;
        } else if (targetModel === 'Claude') {
          systemInstruction += `\n\nTARGET MODEL SPECIFICS (Claude):
- Format the prompt to use XML tags (e.g., <context>, <instructions>, <input_data>) to structure complex information.
- Keep instructions highly detailed and explicit.
- Use a clear prefix if the user requested a specific starting output.`;
        } else if (targetModel === 'Gemini') {
          systemInstruction += `\n\nTARGET MODEL SPECIFICS (Gemini):
- Format the prompt to be direct, structured, and utilize bulleted lists for constraints.
- Clearly segment instructions, examples, and user input data.
- Request explicit formatting rules for the output.`;
        } else {
          systemInstruction += `\n\nTARGET MODEL SPECIFICS (General):
- Produce a clean, balanced, general-purpose prompt structure that works well across all major LLMs.`;
        }

        systemInstruction += `\n\nSTRUCTURE FORMAT:
You must output the optimized prompt in this exact Markdown structure (omit any sections that do not apply based on the original request):

### Task
[A concise, active-verb sentence describing exactly what the AI must do.]

### Context
[Relevant background details or references needed to complete the task effectively.]

### Constraints
- [List specific limitations, rules, stylistic limits, or negative instructions.]
- [Constraint 2, etc.]

### Output Format
[Define the format, structure, or tone of the desired output (e.g., Markdown table, bulleted list, JSON, code snippet).]`;

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: originalPrompt,
          config: {
            systemInstruction,
            temperature: validTemp
          }
        });
        simplifiedPrompt = response.text;
      } catch (aiError) {
        console.error('Gemini API execution failed, falling back to mock:', aiError.message);
        simplifiedPrompt = mockOptimize(originalPrompt, targetModel) + `\n\n*(Heuristic fallback applied due to API error: ${aiError.message})*`;
      }
    }

    // Save prompt record in database
    const savedPrompt = await Prompt.create({
      userId: req.user.userId,
      originalPrompt,
      simplifiedPrompt,
      targetModel,
      temperature: validTemp
    });

    return res.json({
      success: true,
      data: savedPrompt
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error during optimization.', error: error.message });
  }
});

// Fetches active user's optimization logs
router.get('/history', auth, async (req, res) => {
  try {
    const history = await Prompt.find({ userId: req.user.userId });
    // Sort manually by date desc (newest first)
    const sortedHistory = history.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    return res.json({
      success: true,
      data: sortedHistory
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error retrieving history.', error: error.message });
  }
});

// Deletes a prompt trace from history
router.delete('/:id', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const deleted = await Prompt.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Prompt history record not found.' });
    }
    return res.json({
      success: true,
      message: 'History entry deleted.'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error deleting history.', error: error.message });
  }
});

export default router;
