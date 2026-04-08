const Reward = require('../models/Reward');

const getRewards = async (req, res, next) => {
    try {
        let rewards = await Reward.find({});
        if (rewards.length === 0) {
            const dummyRewards = [
                { badge_id: "badge1", name: "First Focus", description: "Completed a 30m focus session", required_points: 50, icon: "🎯" },
                { badge_id: "badge2", name: "Digital Minimalist", description: "Stay under 2hrs screen time", required_points: 200, icon: "🌱" }
            ];
            await Reward.insertMany(dummyRewards);
            rewards = await Reward.find({});
        }

        res.status(200).json({
            points: 120, // Dummy score points
            badges: rewards,
            rewards: rewards.map(r => ({ ...r.toObject(), earned: true })) // Treat all as dummy earned
        });

    } catch (err) {
        console.error("Rewards API Error:", err);
        res.status(500).json({ error: "Failed to load rewards" });
    }
};

module.exports = { getRewards };
