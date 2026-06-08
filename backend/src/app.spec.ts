import request from 'supertest';
import app from './index';
import * as db from './database/db';

jest.mock('./database/db', () => ({
  query: jest.fn(),
  initDb: jest.fn(),
}));

describe('WorkBharat API Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Authentication Endpoints', () => {
    it('should register a new user successfully', async () => {
      const mockUserResult = {
        rows: [{ id: 'mock-uuid-123', name: 'Alok Singh', phone: '9876543210', role: 'employer' }],
      };
      (db.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [] }) // phone check
        .mockResolvedValueOnce(mockUserResult); // insert user

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alok Singh',
          phone: '9876543210',
          password: 'securepassword',
          role: 'employer',
        });

      expect(res.status).toBe(201);
      expect(res.body.user.name).toBe('Alok Singh');
      expect(res.headers['set-cookie']).toBeDefined();
      expect(res.headers['set-cookie'][0]).toContain('token=');
      expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
    });

    it('should block duplicate phone numbers on registration', async () => {
      (db.query as jest.Mock).mockResolvedValueOnce({ rows: [{ id: 'existing-id' }] });

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Dupe User',
          phone: '9876543210',
          password: 'password',
          role: 'worker',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('already registered');
    });
  });

  describe('IVR Webhooks', () => {
    it('should render standard TwiML with Gather for incoming calls', async () => {
      const mockJob = { rows: [{ title: 'Driver', base_salary: 15000, employer_id: 'emp-123' }] };
      const mockWorker = { rows: [{ name: 'Ajeet Kumar' }] };
      const mockEmployer = { rows: [{ name: 'Shyam Logistics' }] };

      (db.query as jest.Mock)
        .mockResolvedValueOnce(mockJob)
        .mockResolvedValueOnce(mockWorker)
        .mockResolvedValueOnce(mockEmployer);

      const res = await request(app)
        .post('/api/ivr/incoming?jobId=job-123&workerId=worker-456&appId=app-789')
        .send();

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/xml');
      expect(res.text).toContain('<Gather');
      expect(res.text).toContain('Ajeet Kumar');
      expect(res.text).toContain('Driver');
      expect(res.text).toContain('15000');
    });

    it('should handle workers pressing 1 (Accept)', async () => {
      (db.query as jest.Mock).mockResolvedValueOnce({ rows: [] }); // Update application query mock

      const res = await request(app)
        .post('/api/ivr/respond?appId=app-789')
        .send({ Digits: '1' });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/xml');
      expect(res.text).toContain('Humne aapka response save kar liya hai');
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE applications'),
        ['ivr_responded_yes', 1, 'app-789']
      );
    });

    it('should handle workers pressing 2 (Decline)', async () => {
      (db.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const res = await request(app)
        .post('/api/ivr/respond?appId=app-789')
        .send({ Digits: '2' });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/xml');
      expect(res.text).toContain('na-manjoori');
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE applications'),
        ['ivr_responded_no', 2, 'app-789']
      );
    });
  });
});
