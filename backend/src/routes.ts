import { Router } from 'express';
import { register, login, logout, getMe } from './controllers/auth.controller';
import { createJob, getJobs, getJobDetails, getMatchesForJob, onboardWorker, triggerIVRCall, deleteJob, updateApplicationStatus } from './controllers/job.controller';
import { incomingIVR, respondIVR } from './controllers/ivr.controller';
import { authenticateJWT, requireRole } from './middleware/auth';

const router = Router();

// Auth routes
router.post('/auth/register', register);
router.post('/auth/login', login);
router.post('/auth/logout', logout);
router.get('/auth/me', authenticateJWT, getMe);

// Job routes
router.post('/jobs', authenticateJWT, requireRole(['employer']), createJob);
router.get('/jobs', authenticateJWT, getJobs);
router.get('/jobs/:id', authenticateJWT, getJobDetails);
router.delete('/jobs/:id', authenticateJWT, requireRole(['employer']), deleteJob);
router.get('/jobs/:id/matches', authenticateJWT, requireRole(['employer', 'associate']), getMatchesForJob);
router.put('/applications/:id/status', authenticateJWT, requireRole(['employer']), updateApplicationStatus);

// Worker Onboarding (Ground Associate only)
router.post('/workers', authenticateJWT, requireRole(['associate']), onboardWorker);

// IVR Integration
router.post('/ivr/call', authenticateJWT, requireRole(['employer']), triggerIVRCall);
router.all('/ivr/incoming', incomingIVR);
router.post('/ivr/respond', respondIVR);

export default router;
