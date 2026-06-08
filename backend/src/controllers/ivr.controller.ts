import { Request, Response } from 'express';
import { query } from '../database/db';
import twilio from 'twilio';

const VoiceResponse = twilio.twiml.VoiceResponse;

export const incomingIVR = async (req: Request, res: Response) => {
  const { jobId, workerId, appId } = req.query;

  if (!jobId || !workerId || !appId) {
    const twiml = new VoiceResponse();
    twiml.say({ voice: 'Polly.Aditi', language: 'hi-IN' }, 'Kripya sahi jaankari ke saath call karein. Alvida.');
    res.type('text/xml');
    return res.send(twiml.toString());
  }

  try {
    // Fetch details
    const jobRes = await query('SELECT title, base_salary, employer_id FROM jobs WHERE id = $1', [jobId]);
    const workerRes = await query('SELECT name FROM users WHERE id = $1', [workerId]);

    if (jobRes.rows.length === 0 || workerRes.rows.length === 0) {
      const twiml = new VoiceResponse();
      twiml.say({ voice: 'Polly.Aditi', language: 'hi-IN' }, 'Kaam ya worker ki jaankari nahi mili. Alvida.');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    const job = jobRes.rows[0];
    const worker = workerRes.rows[0];
    const employerRes = await query('SELECT name FROM users WHERE id = $1', [job.employer_id]);
    const employerName = employerRes.rows[0]?.name || 'Naye employer';

    const twiml = new VoiceResponse();
    const gather = twiml.gather({
      numDigits: 1,
      action: `/api/ivr/respond?appId=${appId}`,
      method: 'POST',
      timeout: 5,
    });

    gather.say(
      { voice: 'Polly.Aditi', language: 'hi-IN' },
      `Namaste ${worker.name}. Aapke liye, ${employerName} ki taraf se, ${job.title} ka kaam hai. Salary hai ${job.base_salary} rupees. Agar aap ye kaam chahte hain, to ek dabayein. Agar aap ye kaam nahi chahte, to do dabayein.`
    );

    // If gather fails to capture input, redirect/replay
    twiml.say({ voice: 'Polly.Aditi', language: 'hi-IN' }, 'Hamein aapka javab nahi mila. Alvida.');

    res.type('text/xml');
    return res.send(twiml.toString());
  } catch (err) {
    console.error('IVR call error:', err);
    const twiml = new VoiceResponse();
    twiml.say({ voice: 'Polly.Aditi', language: 'hi-IN' }, 'Koyi takneeki kharabi aayi hai. Kripya baad mein koshish karein.');
    res.type('text/xml');
    return res.send(twiml.toString());
  }
};

export const respondIVR = async (req: Request, res: Response) => {
  const { appId } = req.query;
  const digits = req.body.Digits;

  const twiml = new VoiceResponse();

  if (!appId || !digits) {
    twiml.say({ voice: 'Polly.Aditi', language: 'hi-IN' }, 'Aapka javab sahi nahi tha. Alvida.');
    res.type('text/xml');
    return res.send(twiml.toString());
  }

  try {
    const responseDigit = parseInt(digits);
    let appStatus = 'ivr_called';

    if (responseDigit === 1) {
      appStatus = 'ivr_responded_yes';
      twiml.say(
        { voice: 'Polly.Aditi', language: 'hi-IN' },
        'Dhanyavaad! Humne aapka response save kar liya hai. Employer aapse jald hi sampark karenge. Alvida.'
      );
    } else if (responseDigit === 2) {
      appStatus = 'ivr_responded_no';
      twiml.say(
        { voice: 'Polly.Aditi', language: 'hi-IN' },
        'Dhanyavaad. Humne aapka na-manjoori response save kar liya hai. Alvida.'
      );
    } else {
      twiml.say(
        { voice: 'Polly.Aditi', language: 'hi-IN' },
        'Aapne galat button dabaya hai. Alvida.'
      );
    }

    // Update application in DB
    await query(
      `UPDATE applications 
       SET status = $1, ivr_response_digit = $2 
       WHERE id = $3`,
      [appStatus, responseDigit, appId]
    );

    res.type('text/xml');
    return res.send(twiml.toString());
  } catch (err) {
    console.error('IVR respond error:', err);
    twiml.say({ voice: 'Polly.Aditi', language: 'hi-IN' }, 'Koyi takneeki kharabi aayi hai. Alvida.');
    res.type('text/xml');
    return res.send(twiml.toString());
  }
};
