const UsageLog = require('../models/UsageLog');
const FocusSession = require('../models/FocusSession');

// Helper to get date boundaries
const getDateBoundaries = (timeframe) => {
    const end = new Date();
    const start = new Date();
    
    if (timeframe === 'daily') {
        start.setHours(0, 0, 0, 0); // Start of today
    } else if (timeframe === 'weekly') {
        start.setDate(start.getDate() - 7); // Last 7 days
    } else if (timeframe === 'monthly') {
        start.setDate(start.getDate() - 28); // Last 4 weeks for clean week division
    } else {
        start.setHours(0, 0, 0, 0); // Default daily
    }
    
    return { start, end };
};

const getAnalytics = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const timeframe = req.query.timeframe || 'daily'; // daily, weekly, monthly
        const { start, end } = getDateBoundaries(timeframe);

        // Fetch Raw Data within timeframe
        const usages = await UsageLog.find({ user_id: userId, timestamp: { $gte: start, $lte: end } }).lean();
        const focusSessions = await FocusSession.find({ user_id: userId, start_time: { $gte: start }, status: { $in: ['completed', 'interrupted'] }}).lean();

        // 1. Process Screen Time Curve (AreaChart) 
        // 2. Process Usage Trend (BarChart)
        let screenTimeCurve = [];
        let usageTrend = [];

        if (timeframe === 'daily') {
            // Group by Hour (0-23)
            const hours = Array.from({ length: 24 }, (_, i) => ({ time: `${i}:00`, usage: 0, _hr: i }));
            const trends = { social_media: 0, entertainment: 0, productivity: 0, other: 0 };
            
            usages.forEach(log => {
                const hr = new Date(log.timestamp).getHours();
                hours[hr].usage += log.usage_time;
                
                const cat = log.category || 'other';
                if(trends[cat] !== undefined) trends[cat] += log.usage_time;
                else trends['other'] += log.usage_time;
            });
            
            // Filter to reasonable viewing hours (e.g. 6am to midnight) or keep all
            screenTimeCurve = hours.filter(h => h._hr >= 6 || h._hr === 0).map(h => ({ time: h.time, usage: Math.round(h.usage) }));
            
            usageTrend = Object.keys(trends).map(k => ({
                name: k.charAt(0).toUpperCase() + k.slice(1).replace('_', ' '),
                value: Math.round(trends[k])
            }));

        } else if (timeframe === 'weekly') {
            // Group by Day (Sun-Sat)
            const daysMap = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
            const daysArr = [0,1,2,3,4,5,6].map(d => ({ time: daysMap[d], usage: 0, _day: d }));
            
            usages.forEach(log => {
                const day = new Date(log.timestamp).getDay();
                const obj = daysArr.find(d => d._day === day);
                if (obj) obj.usage += log.usage_time;
            });
            
            screenTimeCurve = daysArr.map(d => ({ time: d.time, usage: Math.round(d.usage) }));
            usageTrend = [...screenTimeCurve]; // Re-use for bar chart in weekly view

        } else if (timeframe === 'monthly') {
            // Group by Week (Week 1, Week 2, Week 3, Week 4)
            const weeks = [
                { time: 'Week 1', usage: 0 },
                { time: 'Week 2', usage: 0 },
                { time: 'Week 3', usage: 0 },
                { time: 'Week 4', usage: 0 }
            ];
            
            usages.forEach(log => {
                const diffTime = Math.abs(end - new Date(log.timestamp));
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                let weekIdx = 3 - Math.floor(diffDays / 7); // 0 corresponds to oldest week (Week 1)
                if (weekIdx < 0) weekIdx = 0;
                if (weekIdx > 3) weekIdx = 3;
                weeks[weekIdx].usage += log.usage_time;
            });
            
            screenTimeCurve = weeks.map(w => ({ time: w.time, usage: Math.round(w.usage) }));
            usageTrend = [...screenTimeCurve];
        }

        // 3. Process App Categories (Pie/Donut Chart)
        const categoryMap = {};
        usages.forEach(log => {
            const cat = log.category || 'other';
            const cleanCat = cat.charAt(0).toUpperCase() + cat.slice(1).replace('_', ' ');
            categoryMap[cleanCat] = (categoryMap[cleanCat] || 0) + log.usage_time;
        });
        
        let appCategories = Object.keys(categoryMap).map(name => ({
            name,
            value: Math.round(categoryMap[name])
        })).sort((a,b) => b.value - a.value);

        if (appCategories.length === 0) {
             appCategories = [{ name: 'No Data', value: 1 }];
        }

        // 4. Process Focus Productivity Trend (Line Chart)
        let focusTrend = [];
        
        if (timeframe === 'daily') {
             // Return individual sessions for today
             focusTrend = focusSessions.map((s, i) => ({
                 time: `Session ${i+1}`,
                 score: s.productivity_score || 0
             }));
        } else if (timeframe === 'weekly') {
             // Return average per day
             const daysMap = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
             const daySums = {};
             const dayCounts = {};
             focusSessions.forEach(s => {
                 const day = daysMap[new Date(s.start_time).getDay()];
                 daySums[day] = (daySums[day] || 0) + (s.productivity_score || 0);
                 dayCounts[day] = (dayCounts[day] || 0) + 1;
             });
             
             focusTrend = Object.keys(daysMap).map(k => {
                 const day = daysMap[k];
                 return {
                     time: day,
                     score: dayCounts[day] ? Math.round(daySums[day] / dayCounts[day]) : 0
                 };
             });
        } else if (timeframe === 'monthly') {
             // Return average per week
             const weekSums = [0,0,0,0];
             const weekCounts = [0,0,0,0];
             
             focusSessions.forEach(s => {
                const diffTime = Math.abs(end - new Date(s.start_time));
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                let weekIdx = 3 - Math.floor(diffDays / 7);
                if (weekIdx < 0) weekIdx = 0;
                if (weekIdx > 3) weekIdx = 3;
                
                weekSums[weekIdx] += (s.productivity_score || 0);
                weekCounts[weekIdx] += 1;
             });
             
             focusTrend = [0,1,2,3].map(i => ({
                 time: `Week ${i+1}`,
                 score: weekCounts[i] ? Math.round(weekSums[i] / weekCounts[i]) : 0
             }));
        }

        res.status(200).json({
            screenTimeCurve,
            usageTrend,
            appCategories,
            focusTrend
        });

    } catch (err) {
        next(err);
    }
};

module.exports = { getAnalytics };
