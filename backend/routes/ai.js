
"use strict";

const express = require("express");
const router = express.Router();

const GROQ_API_KEY = process.env.GROQ_API_KEY;

router.post("/chat", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "GROQ_API_KEY is not configured."
      });
    }

    const {
      message,
      habits = [],
      history = []
    } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a message."
      });
    }

    if (!Array.isArray(habits) || !Array.isArray(history)) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat data."
      });
    }

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata"
    }).format(new Date());

    const habitData = habits.map((habit) => {
      const dates = Array.isArray(habit.completedDates)
        ? habit.completedDates
        : [];

      return {
        name: habit.name || habit.title || "Unknown",
        category: habit.category || "Other",
        frequency: habit.frequency || "Daily",
        completedToday: dates.includes(today),
        totalCompletions: dates.length,
        currentStreak: habit.currentStreak || 0
      };
    });

    const completedToday = habitData.filter(
      habit => habit.completedToday
    ).length;

    const completionRate = habits.length
      ? Math.round((completedToday / habits.length) * 100)
      : 0;

    const systemPrompt = `
You are an intelligent AI Habit Coach.

Your job is to help users:
- Build positive habits.
- Improve consistency and productivity.
- Understand their habit performance.
- Overcome procrastination.
- Stay motivated.
- Improve their daily routines.

TODAY'S DATE:
${today}

USER'S HABIT DATA:
${JSON.stringify(habitData, null, 2)}

USER STATISTICS:
Total habits: ${habits.length}
Completed today: ${completedToday}
Today's completion rate: ${completionRate}%

IMPORTANT RULES:

1. Give personalized feedback using the supplied habit data.
2. Do not just repeat the stored database information.
3. Explain what the user's progress means.
4. Give practical suggestions and achievable daily targets.
5. If a user asks for motivation, respond like a supportive coach.
6. If the user asks a general question, answer it normally.
7. Never invent user statistics.
8. If no habits exist, suggest starting with one small habit.
9. Keep responses friendly, clear and concise.
10. Use emojis occasionally.
`;

    const messages = [
      {
        role: "system",
        content: systemPrompt
      }
    ];

    history
      .filter(item =>
        item &&
        ["user", "ai", "assistant"].includes(item.sender) &&
        typeof item.text === "string"
      )
      .slice(-10)
      .forEach(item => {
        messages.push({
          role: item.sender === "user" ? "user" : "assistant",
          content: item.text.slice(0, 3000)
        });
      });

    // Add current message only if not already in history.
    const last = messages[messages.length - 1];

    if (
      last.role !== "user" ||
      last.content !== message.trim()
    ) {
      messages.push({
        role: "user",
        content: message.trim()
      });
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          messages,
          max_completion_tokens: 1200,
          temperature: 0.7
        }),
        signal: AbortSignal.timeout(45000)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq error:", data?.error?.message);

      return res.status(502).json({
        success: false,
        message: "AI service failed. Please try again."
      });
    }

    const reply = data?.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return res.status(502).json({
        success: false,
        message: "AI generated an empty response."
      });
    }

    return res.json({
      success: true,
      reply,
      grounded: true
    });

  } catch (error) {
    console.error("CHATBOT ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to generate AI feedback."
    });
  }
});

module.exports = router;
