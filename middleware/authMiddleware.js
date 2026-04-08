const User = require('../models/User');

const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized, no token' });
    }

    const token = authHeader.split(' ')[1];

    try {
        // Since token is user_id for this mock, we can just look it up
        const user = await User.findById(token);
        if (!user) {
            return res.status(401).json({ error: 'Token is invalid' });
        }
        req.user = { id: user._id, username: user.name };
        next();
    } catch (err) {
        res.status(401).json({ error: 'Token is invalid' });
    }
};

module.exports = authMiddleware;
