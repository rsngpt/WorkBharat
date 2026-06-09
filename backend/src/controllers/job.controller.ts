import { Response } from 'express';
import * as bcrypt from 'bcryptjs';
import { query } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';
import twilio from 'twilio';

// Twilio Client configuration (lazily evaluated to handle module load order)
const getTwilioConfig = () => {
  const twilioSid = process.env.IVR_PROVIDER_SID || process.env.TWILIO_ACCOUNT_SID;
  const twilioAuthToken = process.env.IVR_AUTH_TOKEN || process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.IVR_FROM_NUMBER || process.env.TWILIO_PHONE_NUMBER;
  const client = twilioSid && twilioAuthToken ? twilio(twilioSid, twilioAuthToken) : null;
  return { client, from: twilioFrom };
};

export const createJob = async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, skills_required, location_name, latitude, longitude, base_salary } = req.body;
  const employerId = req.user?.id;

  if (!title || !location_name || latitude === undefined || longitude === undefined || !base_salary) {
    return res.status(400).json({ error: 'Title, location, latitude, longitude, and salary are required.' });
  }

  try {
    const result = await query(
      `INSERT INTO jobs (employer_id, title, description, skills_required, location_name, latitude, longitude, base_salary)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        employerId,
        title,
        description || '',
        skills_required || [],
        location_name,
        parseFloat(latitude),
        parseFloat(longitude),
        parseFloat(base_salary),
      ]
    );

    return res.status(201).json({ message: 'Job created successfully.', job: result.rows[0] });
  } catch (err) {
    console.error('Create job error:', err);
    return res.status(500).json({ error: 'Server error creating job.' });
  }
};

export const getJobs = async (req: AuthenticatedRequest, res: Response) => {
  try {
    let result;
    if (req.user?.role === 'employer') {
      // Employers view their own postings
      result = await query('SELECT * FROM jobs WHERE employer_id = $1 ORDER BY created_at DESC', [req.user.id]);
    } else {
      // Workers/Associates view all active jobs
      result = await query("SELECT * FROM jobs WHERE status = 'open' ORDER BY created_at DESC");
    }
    return res.status(200).json({ jobs: result.rows });
  } catch (err) {
    console.error('Get jobs error:', err);
    return res.status(500).json({ error: 'Server error fetching jobs.' });
  }
};

export const getJobDetails = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  try {
    const jobResult = await query('SELECT * FROM jobs WHERE id = $1', [id]);
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found.' });
    }
    return res.status(200).json({ job: jobResult.rows[0] });
  } catch (err) {
    console.error('Get job details error:', err);
    return res.status(500).json({ error: 'Server error fetching job details.' });
  }
};

// Hyperlocal Haversine SQL Matching
export const getMatchesForJob = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  try {
    const jobResult = await query('SELECT * FROM jobs WHERE id = $1', [id]);
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found.' });
    }
    const job = jobResult.rows[0];

    // Find workers within 25km with matching skills
    // We use the Haversine distance formula directly in the SQL SELECT
    const matchesResult = await query(
      `SELECT 
        u.id as worker_id, 
        u.name, 
        u.phone, 
        p.skills, 
        p.verified,
        p.latitude,
        p.longitude,
        (
          6371 * acos(
            cos(radians($1)) * cos(radians(p.latitude)) * 
            cos(radians(p.longitude) - radians($2)) + 
            sin(radians($1)) * sin(radians(p.latitude))
          )
        ) AS distance,
        -- Calculate simple match score based on skills overlap
        (
          SELECT COALESCE(
            (SELECT COUNT(*)::float FROM unnest(p.skills) s WHERE s = ANY($3)) / 
            NULLIF(array_length($3, 1), 0), 
            0
          ) * 100
        ) AS skill_match_score,
        a.status as application_status,
        a.id as application_id
       FROM users u
       JOIN profiles p ON u.id = p.user_id
       LEFT JOIN applications a ON a.job_id = $4 AND a.worker_id = u.id
       WHERE u.role = 'worker'
         -- Skills overlap filter
         AND p.skills && $3
         -- Distance filter (within 25 km)
         AND (
           6371 * acos(
             cos(radians($1)) * cos(radians(p.latitude)) * 
             cos(radians(p.longitude) - radians($2)) + 
             sin(radians($1)) * sin(radians(p.latitude))
           )
         ) <= 25
       ORDER BY skill_match_score DESC, distance ASC`,
      [job.latitude, job.longitude, job.skills_required, job.id]
    );

    return res.status(200).json({ matches: matchesResult.rows });
  } catch (err) {
    console.error('Job matching error:', err);
    return res.status(500).json({ error: 'Server error matching jobs.' });
  }
};

// Ground Network Associate onboard worker
export const onboardWorker = async (req: AuthenticatedRequest, res: Response) => {
  const { name, phone, skills, languages, latitude, longitude } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ error: 'Worker name and phone number are required.' });
  }

  try {
    // Check if worker already exists
    const userCheck = await query('SELECT id FROM users WHERE phone = $1', [phone]);
    let workerId;

    if (userCheck.rows.length > 0) {
      workerId = userCheck.rows[0].id;
      // Update existing profile
      await query(
        `UPDATE profiles 
         SET skills = $1, languages = $2, latitude = $3, longitude = $4, verified = true
         WHERE user_id = $5`,
        [skills || [], languages || [], parseFloat(latitude), parseFloat(longitude), workerId]
      );
    } else {
      // Create a mock password for offline workers
      const mockPassword = Math.random().toString(36).slice(-8);
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(mockPassword, salt);

      // Insert new user
      const userResult = await query(
        `INSERT INTO users (name, phone, password_hash, role) 
         VALUES ($1, $2, $3, 'worker') 
         RETURNING id`,
        [name, phone, passwordHash]
      );
      workerId = userResult.rows[0].id;

      // Create verified profile
      await query(
        `INSERT INTO profiles (user_id, skills, languages, latitude, longitude, verified) 
         VALUES ($1, $2, $3, $4, $5, true)`,
        [workerId, skills || [], languages || [], parseFloat(latitude), parseFloat(longitude)]
      );
    }

    return res.status(201).json({
      message: 'Worker onboarded successfully and verified by associate.',
      workerId,
    });
  } catch (err) {
    console.error('Onboard worker error:', err);
    return res.status(500).json({ error: 'Server error onboarding worker.' });
  }
};

// Trigger automated IVR Call to worker
export const triggerIVRCall = async (req: AuthenticatedRequest, res: Response) => {
  const { jobId, workerId } = req.body;

  if (!jobId || !workerId) {
    return res.status(400).json({ error: 'jobId and workerId are required.' });
  }

  try {
    // Fetch job details and worker details
    const jobRes = await query('SELECT * FROM jobs WHERE id = $1', [jobId]);
    const workerRes = await query('SELECT name, phone FROM users WHERE id = $1', [workerId]);

    if (jobRes.rows.length === 0 || workerRes.rows.length === 0) {
      return res.status(404).json({ error: 'Job or worker not found.' });
    }

    const job = jobRes.rows[0];
    const worker = workerRes.rows[0];

    // Create or update application status
    let appResult = await query(
      'SELECT id FROM applications WHERE job_id = $1 AND worker_id = $2',
      [jobId, workerId]
    );

    let applicationId;
    if (appResult.rows.length === 0) {
      const insertResult = await query(
        `INSERT INTO applications (job_id, worker_id, status) 
         VALUES ($1, $2, 'ivr_called') 
         RETURNING id`,
        [jobId, workerId]
      );
      applicationId = insertResult.rows[0].id;
    } else {
      applicationId = appResult.rows[0].id;
      await query(
        `UPDATE applications 
         SET status = 'ivr_called', ivr_response_digit = NULL, ivr_call_sid = NULL 
         WHERE id = $1`,
        [applicationId]
      );
    }

    // Call Twilio
    const { client, from } = getTwilioConfig();
    if (!client) {
      console.log(`[Twilio Mock] Calling worker ${worker.name} (${worker.phone}) for job "${job.title}"`);
      // Simulating call for dev environment
      await query(
        `UPDATE applications 
         SET status = 'ivr_called', ivr_call_sid = $1 
         WHERE id = $2`,
        ['MOCK_CALL_SID_' + Date.now(), applicationId]
      );
      return res.status(200).json({
        message: 'IVR Call triggered successfully (MOCK mode).',
        applicationId,
      });
    }

    const hostUrl = process.env.PUBLIC_URL || `http://${req.headers.host}`;
    const call = await client.calls.create({
      url: `${hostUrl}/api/ivr/incoming?jobId=${jobId}&workerId=${workerId}&appId=${applicationId}`,
      to: worker.phone,
      from: from!,
    });

    await query(
      `UPDATE applications 
       SET ivr_call_sid = $1 
       WHERE id = $2`,
      [call.sid, applicationId]
    );

    return res.status(200).json({
      message: 'IVR Call triggered successfully via Twilio.',
      callSid: call.sid,
      applicationId,
    });
  } catch (err) {
    console.error('Trigger IVR call error:', err);
    return res.status(500).json({ error: 'Server error triggering IVR call.' });
  }
};

// Delete a job posting (and cascade delete applications/payouts)
export const deleteJob = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const employerId = req.user?.id;

  try {
    const result = await query(
      'DELETE FROM jobs WHERE id = $1 AND employer_id = $2 RETURNING *',
      [id, employerId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found or unauthorized.' });
    }

    return res.status(200).json({ message: 'Job deleted successfully.' });
  } catch (err) {
    console.error('Delete job error:', err);
    return res.status(500).json({ error: 'Server error deleting job.' });
  }
};

// Update status of worker match application (e.g., set to 'accepted' when hired)
export const updateApplicationStatus = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status) {
    return res.status(400).json({ error: 'Status is required.' });
  }

  try {
    const result = await query(
      `UPDATE applications 
       SET status = $1 
       WHERE id = $2 
       RETURNING *`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    return res.status(200).json({ message: 'Application status updated.', application: result.rows[0] });
  } catch (err) {
    console.error('Update application status error:', err);
    return res.status(500).json({ error: 'Server error updating application status.' });
  }
};
