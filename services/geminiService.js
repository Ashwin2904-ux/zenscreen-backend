const { GoogleGenerativeAI } = require('@google/generative-ai');

// Verify API key is loaded
if (!process.env.GEMINI_API_KEY) {
    console.error("⚠️  WARNING: GEMINI_API_KEY is not set in .env file!");
} else {
    console.log("✅ GEMINI_API_KEY loaded successfully (starts with:", process.env.GEMINI_API_KEY.substring(0, 10) + "...)");
}

// Initialize the Google Generative AI client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'dummy-key');

// Cascading model fallback chain — current stable models only
// gemini-2.0-flash is DEPRECATED (quota=0), gemini-1.5-flash is REMOVED (404)
const MODEL_CHAIN = [
    "gemini-2.5-flash-lite",  // Fastest, cheapest, most available
    "gemini-2.5-flash",       // Primary model, sometimes 503 under high demand
];

/**
 * Offline fallback responses — used when ALL Gemini models fail.
 * These provide contextual wellness coaching without any API dependency.
 */
const getOfflineFallbackResponse = (message, contextData) => {
    const screenTime = contextData?.daily_screen_time || 0;
    const socialMedia = contextData?.social_media_usage || 0;
    const lowerMsg = (message || '').toLowerCase();

    // Context-aware responses based on user's message intent
    if (lowerMsg.includes('screen time') || lowerMsg.includes('usage') || lowerMsg.includes('how much')) {
        if (screenTime > 0) {
            return `Based on your data, you've used your phone for ${screenTime} minutes today. ${screenTime > 120 ? "That's quite a bit — try setting a 30-minute timer before your next session to build awareness. 🕐" : "That's reasonable! Keep it up by being intentional about when you pick up your device. 👍"}`;
        }
        return "I don't have your usage data recorded yet! Start using the app and your screen time will be tracked automatically. Check back soon for personalized insights! 📊";
    }

    if (lowerMsg.includes('social media') || lowerMsg.includes('instagram') || lowerMsg.includes('tiktok') || lowerMsg.includes('addiction')) {
        return `Social media is designed to keep you scrolling — it's not your fault! Here are 3 quick wins:\n\n1. 🔕 Turn off non-essential notifications\n2. ⏰ Set a 15-minute daily limit for each app\n3. 📱 Move social apps off your home screen\n\n${socialMedia > 60 ? `You've spent ${socialMedia} minutes on social media today. Try using Focus Mode to take a break! 🛡️` : "Small changes add up. Start with one tip and build from there! 💪"}`;
    }

    if (lowerMsg.includes('focus') || lowerMsg.includes('productive') || lowerMsg.includes('distract')) {
        return "Here's a quick focus recipe 🎯:\n\n1. Pick ONE task to work on\n2. Set a 25-minute Focus Mode session\n3. Block your most distracting apps\n4. Take a 5-minute break, then repeat\n\nThis is the Pomodoro technique — it works because your brain loves short, intense bursts! Try it now from the Focus tab. 🚀";
    }

    if (lowerMsg.includes('detox') || lowerMsg.includes('break') || lowerMsg.includes('less')) {
        return "Ready for a digital detox? Here's a gentle 7-day plan:\n\n📅 Day 1-2: Track your usage (awareness)\n📅 Day 3-4: Remove 1 app from home screen\n📅 Day 5-6: Set screen-free hours (meals, bedtime)\n📅 Day 7: Full digital sunset — no screens after 8 PM\n\nYou don't have to go cold turkey. Small steps lead to lasting change! 🌱";
    }

    if (lowerMsg.includes('sleep') || lowerMsg.includes('night') || lowerMsg.includes('bedtime')) {
        return "Blue light from screens suppresses melatonin and disrupts your sleep cycle 😴\n\nTry these tonight:\n• 📵 No screens 30 minutes before bed\n• 🌙 Use night mode / blue light filter\n• 📖 Replace scrolling with reading\n• 🛡️ Set a Focus Mode to start at your bedtime\n\nBetter sleep = better focus tomorrow! 💤";
    }

    if (lowerMsg.includes('hello') || lowerMsg.includes('hi') || lowerMsg.includes('hey') || lowerMsg.includes('help')) {
        return `Hey there! 👋 I'm your AI Wellness Coach. I can help you with:\n\n• 📊 Understanding your screen time habits\n• 🎯 Building a focus routine\n• 📱 Reducing social media use\n• 😴 Improving your digital sleep hygiene\n• 🌱 Creating a digital detox plan\n\n${screenTime > 0 ? `You've logged ${screenTime} minutes of screen time today. Want me to analyze your patterns?` : "What would you like to work on first?"} 😊`;
    }

    // Generic wellness response for anything else
    const genericResponses = [
        `Great question! Here's my take: mindful tech use is a skill, not a destination. Start by checking your screen time daily, pick ONE habit to improve this week, and use Focus Mode when you need deep work. You've got this! 💪`,
        `The fact that you're here means you care about your digital wellbeing — that's already a win! 🏆\n\nTry this: before opening any app, ask yourself "What do I need from this?" It turns mindless scrolling into intentional use. Small shift, big impact!`,
        `Here's a powerful tip: create "phone-free zones" in your life. Start with meals or the first 30 minutes after waking up. Your brain will thank you for the space to think clearly! 🧠✨`,
    ];
    return genericResponses[Math.floor(Math.random() * genericResponses.length)];
};

/**
 * Format conversation history into Gemini-compatible alternating user/model format.
 */
const formatHistory = (history) => {
    let formattedHistory = [];
    let lastRole = null;

    for (const msg of history) {
        const role = (msg.sender === 'user' || msg.role === 'user') ? 'user' : 'model';
        const textContent = msg.text || (msg.parts && msg.parts[0]?.text);

        if (!textContent || !textContent.trim()) continue;
        if (formattedHistory.length === 0 && role !== 'user') continue;
        if (role === lastRole) continue;

        formattedHistory.push({
            role: role,
            parts: [{ text: textContent }]
        });
        lastRole = role;
    }

    return formattedHistory;
};

/**
 * Get a chat response from the Gemini AI model.
 * Uses a cascading model fallback chain + offline fallback for 100% reliability.
 * @param {string} message - The user's message
 * @param {object} contextData - User's usage context data
 * @param {Array} history - Conversation history
 * @returns {string} AI response text
 */
const getChatResponse = async (message, contextData = {}, history = []) => {
    const systemPrompt = `You are an AI Digital Wellness Coach for the ZenScreen app.
Based on the following user data, provide personalized advice:
User Data:
- Daily Screen Time: ${contextData.daily_screen_time || 0} minutes
- Social Media Usage: ${contextData.social_media_usage || 0} minutes
- Overall Addiction Level / Risk Level: ${contextData.addiction_level || 'Unknown'}

Be supportive, concise, and offer actionable steps.
Respond conversationally, like a friendly coach. Keep responses mostly below 3 paragraphs. Don't sound robotic. Use emojis sometimes.
Ensure the response addresses their direct message.
`;

    const formattedHistory = formatHistory(history);
    let lastError = null;

    // Try each model in the chain until one works
    for (const modelName of MODEL_CHAIN) {
        try {
            console.log(`🔄 Trying model: ${modelName}...`);
            const model = genAI.getGenerativeModel({
                model: modelName,
                systemInstruction: systemPrompt
            });

            const chat = model.startChat({ history: formattedHistory });
            const result = await chat.sendMessage(message);
            const responseText = result.response.text();

            console.log(`✅ Gemini API responded successfully via ${modelName}`);
            return responseText;

        } catch (error) {
            lastError = error;
            const errMsg = error.message || String(error);
            console.warn(`⚠️ Model ${modelName} failed: ${errMsg}`);

            // If it's a transient/quota error, try next model
            if (errMsg.includes('503') || errMsg.includes('429') || 
                errMsg.includes('overloaded') || errMsg.includes('high demand') ||
                errMsg.includes('Service Unavailable') || errMsg.includes('RESOURCE_EXHAUSTED') ||
                errMsg.includes('quota') || errMsg.includes('404')) {
                console.log(`↪️ Falling back to next model...`);
                continue;
            }

            // For non-transient errors (bad API key format, etc.), still try next model
            console.log(`↪️ Non-transient error, still trying next model...`);
            continue;
        }
    }

    // ALL API models exhausted — use intelligent offline fallback
    console.warn("⚠️ All Gemini models failed. Using offline fallback response.");
    console.warn("Last error was:", lastError?.message);
    return getOfflineFallbackResponse(message, contextData);
};

module.exports = {
    getChatResponse
};
