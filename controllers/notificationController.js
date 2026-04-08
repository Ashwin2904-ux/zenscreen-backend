const Notification = require('../models/Notification');

// Internal helper for other controllers
const createNotification = async (userId, message, type = 'info') => {
    try {
        const notif = new Notification({
            user_id: userId,
            message,
            type
        });
        await notif.save();
        return notif;
    } catch (err) {
        console.error("Failed to create notification:", err);
    }
};

const getNotifications = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const notifications = await Notification.find({ user_id: userId })
            .sort({ created_at: -1 })
            .limit(20);
            
        res.status(200).json(notifications);
    } catch (err) {
        next(err);
    }
};

const getUnreadCount = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const count = await Notification.countDocuments({ user_id: userId, is_read: false });
        res.status(200).json({ count });
    } catch (err) {
        next(err);
    }
};

const markAsRead = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { id } = req.params;
        
        if (id === 'all') {
            await Notification.updateMany({ user_id: userId, is_read: false }, { is_read: true });
        } else {
            await Notification.findOneAndUpdate({ _id: id, user_id: userId }, { is_read: true });
        }
        
        res.status(200).json({ success: true });
    } catch (err) {
        next(err);
    }
};

module.exports = { createNotification, getNotifications, getUnreadCount, markAsRead };
