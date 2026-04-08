const Habit = require('../models/Habit');

const getHabits = async (req, res, next) => {
    try {
        // Find existing habits, if none, create dummy data
        let habits = await Habit.find({});
        if (habits.length === 0) {
            const dummyHabits = [
                { habit_title: "Social Media Detachment", description: "Use screen limits.", category: "social_media", impact_level: "High", icon: "📱" },
                { habit_title: "Morning Walk", description: "No phone first hour.", category: "health", impact_level: "Medium", icon: "🚶" }
            ];
            await Habit.insertMany(dummyHabits);
            habits = await Habit.find({});
        }

        // Return list of habits with progress
        res.status(200).json({
            habits: habits.map(h => ({
                id: h._id,
                title: h.habit_title,
                description: h.description,
                category: h.category,
                impact: h.impact_level,
                icon: h.icon,
                progress: Math.floor(Math.random() * 100) // Dummy progress
            }))
        });

    } catch (err) {
        console.error("Habit API Error:", err);
        res.status(500).json({ error: "Failed to load habit recommendations" });
    }
};

module.exports = { getHabits };
