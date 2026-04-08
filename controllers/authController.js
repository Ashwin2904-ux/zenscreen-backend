const User = require('../models/User');

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        
        let user = await User.findOne({ email });
        
        if (!user) {
            // Auto-register feature for easy demo testing
            user = await User.create({ 
                name: email.split('@')[0], 
                email: email, 
                password: password || 'dummy' 
            });
        }
        
        // Use user._id as a mock token for development
        res.json({ token: user._id.toString(), user });
    } catch (err) {
        next(err);
    }
};

const signup = async (req, res, next) => {
    try {
        const { username, email, password } = req.body;
        const user = await User.create({ name: username, email, password });
        res.status(201).json({ token: user._id.toString(), user });
    } catch(err) {
         next(err);
    }
};

module.exports = { login, signup };
