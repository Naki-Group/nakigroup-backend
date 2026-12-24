const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const hrAccounts = require('../controllers/hrAccountController');
const { requireAuth, requireSuperAdmin } = require('../middleware/authMiddleware');

router.post('/login', authController.login);
router.get('/me', requireAuth, authController.getMe);
router.use('/hr-accounts', requireAuth, requireSuperAdmin);
router.get('/hr-accounts', hrAccounts.list);
router.post('/hr-accounts', hrAccounts.create);
router.patch('/hr-accounts/:id/status', hrAccounts.setStatus);
router.patch('/hr-accounts/:id/password', hrAccounts.resetPassword);

module.exports = router;

