class NotificationService {
    static send(userId, message) {
        console.log(`[Notification to User ${userId}]: ${message}`);
        // This is a placeholder for push notifications, web sockets, or email integration
    }
}

module.exports = NotificationService;
