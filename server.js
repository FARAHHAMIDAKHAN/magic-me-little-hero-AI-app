

import axios from "axios";

import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { GoogleGenerativeAI } from "@google/generative-ai";


const app = express();
app.use(cors());
// app.use(bodyParser.json());
app.use(bodyParser.json({ limit: "10mb" }));
app.use(bodyParser.urlencoded({ limit: "10mb", extended: true }));

// 📸 Route: Generate avatar with Gemini
// app.post("/api/avatar", async (req, res) => {
//   try {
//     const { prompt } = req.body; // e.g. "A cartoon avatar of a 7-year-old child with glasses"

//     const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-image-preview" });

//     const result = await model.generateContent({
//       contents: [{ role: "user", parts: [{ text: prompt }] }],
//     });

//     const imageBase64 = result.response.candidates[0].content.parts[0].inlineData.data;

//     res.json({ image: `data:image/png;base64,${imageBase64}` });
//   } catch (err) {
//     console.error("Gemini avatar error:", err);
//     res.status(500).json({ error: "Avatar generation failed" });
//   }
// });

app.post("/api/avatar", async (req, res) => {
  try {
    console.log("No model provided yet")
  } catch (err) {
    console.error("avatar error:", err);
    res.status(500).json({ error: "Image generation failed" });
  }
});


// 📢 Route: Read Aloud with ElevenLabs (English only)

// 🔑 Load Gemini API Key
// console.log("Gemini key:", process.env.GEMINI_API_KEY);
// console.log("Gemini API key length:", process.env.GEMINI_API_KEY?.length);
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Helper: retry with backoff
async function generateWithRetry(model, prompt, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      return result.response.text();
    } catch (err) {
      if (err.status === 503 && attempt < retries) {
        console.log(`⚠️ 503 overload, retrying in ${attempt * 2}s...`);
        await new Promise(res => setTimeout(res, attempt * 2000));
      } else {
        throw err;
      }
    }
  }
}
// Simple cache object
const storyCache = new Map();

// 📖 Route: Generate story
app.post("/api/story", async (req, res) => {
  try {
    const { childName, childAge, interests, selectedRole, language } = req.body;

    // Create a unique key for this request
    const cacheKey = `${childName}-${childAge}-${interests}-${selectedRole}-${language}`;

    // If we already have it cached → return it instantly
    if (storyCache.has(cacheKey)) {
      console.log("✅ Cache hit!");
      return res.json(storyCache.get(cacheKey));
    }

    // Otherwise → generate with Gemini
    const prompt = `
  Create a motivational, child-friendly story for ${childName}, who is ${childAge} years old.
  Their favorite things: ${interests || "surprise them"}.
  In this story, they are a ${selectedRole}.
  Keep the tone positive, realistic, and age-appropriate.
  Avoid magic, fantasy, or supernatural elements.
  Write the story in present tense.
  The story should inspire confidence, kindness, and problem-solving.
  Write the story in ${language}.
    `;


  // Create a motivational, child-friendly story for ${childName}, who is ${childAge} years old.
  // Their favorite things: ${interests || "surprise them"}.
  // In this story, they are a ${selectedRole}.
  // Keep the tone positive, realistic, and age-appropriate.
  // Avoid magic, fantasy, or supernatural elements.
  // The story should inspire confidence, kindness, and problem-solving.
  // Write the story in ${language}.



    let model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    let story;
    try {
      story = await generateWithRetry(model, prompt, 3);
    } catch (err) {
      console.log("⚠️ Flash failed, falling back to Pro...");
      model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });
      story = await generateWithRetry(model, prompt, 2);
    }

    // Prepare response
    const responseData = {
      title: `${childName}'s Adventure as a ${selectedRole}`,
      emoji: "📖",
      story,
    };

    // Save to cache
    storyCache.set(cacheKey, responseData);

    res.json(responseData);
  } catch (err) {
    console.error("Gemini API error:", err);
    res.status(500).json({ error: "Failed to generate story" });
  }
});


// ✅ Start server
const PORT = 5000;
app.listen(PORT, () =>
  console.log(`✅ Server running on http://localhost:${PORT}`)
);


