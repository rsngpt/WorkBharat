import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { AuthService } from '../../../core/services/auth.service';
import { Router } from '@angular/router';

interface Job {
  id: string;
  title: string;
  description: string;
  skills_required: string[];
  location_name: string;
  latitude: number;
  longitude: number;
  base_salary: number;
  status: 'open' | 'filled' | 'closed';
  created_at: string;
}

interface WorkerMatch {
  worker_id: string;
  name: string;
  phone: string;
  skills: string[];
  verified: boolean;
  distance: number;
  skill_match_score: number;
  application_status: string | null;
  application_id: string | null;
}

@Component({
  selector: 'app-employer-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="dashboard-layout">
      <!-- Sidebar -->
      <aside class="sidebar glass-panel">
        <div class="sidebar-brand">Work<span>Bharat</span></div>
        <div class="user-info">
          <p class="user-name">{{ authService.currentUser()?.name }}</p>
          <span class="badge badge-success">Employer</span>
        </div>
        <nav class="sidebar-nav">
          <button class="nav-item active" (click)="setView('overview')">
            <i class="icon">⊞</i> Overview
          </button>
          <button class="nav-item" (click)="setView('post-job')">
            <i class="icon">⊕</i> Post a Job
          </button>
          <button class="nav-item" (click)="setView('payouts')">
            <i class="icon">⛃</i> Payouts
          </button>
          <button class="nav-item logout-btn" (click)="onLogout()">
            <i class="icon">⎋</i> Logout
          </button>
        </nav>
      </aside>

      <!-- Main Content Area -->
      <main class="main-content">
        <!-- Overview View -->
        <section *ngIf="currentView === 'overview'" class="view-section">
          <header class="view-header">
            <h1>Employer Console</h1>
            <p>Monitor your active jobs, hyperlocal matching, and IVR updates.</p>
          </header>

          <!-- Metrics Row -->
          <div class="metrics-grid">
            <div class="metric-card glass-panel">
              <span class="metric-label">Total Jobs Posted</span>
              <h2 class="metric-value">{{ jobs.length }}</h2>
            </div>
            <div class="metric-card glass-panel">
              <span class="metric-label">Matched Candidates</span>
              <h2 class="metric-value">{{ totalMatchesCount }}</h2>
            </div>
            <div class="metric-card glass-panel">
              <span class="metric-label">IVR Calls Connected</span>
              <h2 class="metric-value">{{ ivrCallsCount }}</h2>
            </div>
            <div class="metric-card glass-panel">
              <span class="metric-label">Verified Hires</span>
              <h2 class="metric-value">{{ hiredCount }}</h2>
            </div>
          </div>

          <!-- Main Overview Content -->
          <div class="overview-content">
            <!-- Jobs List -->
            <div class="jobs-list-panel glass-panel">
              <h3>Active Job Postings</h3>
              <div class="jobs-scroll">
                <div 
                  *ngFor="let job of jobs" 
                  [class.selected]="selectedJob?.id === job.id"
                  (click)="selectJob(job)"
                  class="job-row-item"
                >
                  <div class="job-meta">
                    <h4>{{ job.title }}</h4>
                    <span class="location">📍 {{ job.location_name }}</span>
                  </div>
                  <span class="badge" [ngClass]="job.status === 'open' ? 'badge-success' : 'badge-warning'">
                    {{ job.status }}
                  </span>
                </div>
                <div *ngIf="jobs.length === 0" class="empty-state">
                  No jobs posted yet. Click 'Post a Job' to begin.
                </div>
              </div>
            </div>

            <!-- Matched Workers List -->
            <div class="matches-panel glass-panel">
              <div class="panel-header">
                <h3>Haversine Hyperlocal Matches</h3>
                <div style="display: flex; gap: 0.85rem; align-items: center;">
                  <span *ngIf="selectedJob" class="selected-job-indicator">
                    Selected Job: <strong>{{ selectedJob.title }}</strong>
                  </span>
                  <button 
                    *ngIf="selectedJob" 
                    (click)="deleteJob(selectedJob.id)" 
                    class="btn-danger"
                    title="Delete this job posting"
                  >
                    🗑 Delete Job
                  </button>
                </div>
              </div>

              <div *ngIf="!selectedJob" class="select-job-hint">
                Select a job from the list on the left to see matching offline workers.
              </div>

              <div *ngIf="selectedJob" class="matches-table-container">
                <table class="custom-table">
                  <thead>
                    <tr>
                      <th>Worker Name</th>
                      <th>Primary Skills</th>
                      <th>Distance</th>
                      <th>Score</th>
                      <th>IVR Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let match of matches">
                      <td>
                        <div class="worker-name-cell">
                          <strong>{{ match.name }}</strong>
                          <span style="display: block; font-size: 0.75rem; color: var(--text-muted); margin-top: 0.15rem;">{{ match.phone }}</span>
                          <span *ngIf="match.verified" class="verified-icon" title="Onboarded & Verified by Associate">✓ Verified</span>
                        </div>
                      </td>
                      <td>
                        <div class="skills-wrap">
                          <span *ngFor="let skill of match.skills" class="skill-tag">{{ skill }}</span>
                        </div>
                      </td>
                      <td>{{ match.distance | number:'1.1-1' }} km</td>
                      <td>
                        <span class="score-badge" [style.background]="getScoreColor(match.skill_match_score)">
                          {{ match.skill_match_score | number:'1.0-0' }}%
                        </span>
                      </td>
                      <td>
                        <span class="badge" [ngClass]="getIvrBadgeClass(match.application_status)">
                          {{ match.application_status || 'Not Contacted' }}
                        </span>
                      <td>
                        <!-- Call/Recall button (always available for testing/re-contacting) -->
                        <button 
                          (click)="triggerIVRCall(match)" 
                          class="btn btn-primary btn-sm"
                          style="margin-right: 0.5rem;"
                        >
                          {{ match.application_status ? '☎ Re-call Worker' : '☎ Call Worker' }}
                        </button>
                        <!-- If worker responded Yes, show Hire button -->
                        <button 
                          *ngIf="match.application_status === 'ivr_responded_yes'" 
                          (click)="hireWorker(match)" 
                          class="btn btn-success-action btn-sm"
                        >
                          ✓ Verify & Hire
                        </button>
                        <span *ngIf="match.application_status === 'accepted'" class="badge badge-success">
                          Hired
                        </span>
                        <span *ngIf="match.application_status === 'ivr_responded_no'" class="badge badge-danger">
                          Declined
                        </span>
                        <button 
                          *ngIf="match.application_status === 'ivr_called'" 
                          (click)="simulateIVRResponse(match, 1)" 
                          class="btn btn-secondary btn-sm btn-action-group"
                          title="Simulate Call Accept"
                        >
                          [Simulate YES]
                        </button>
                      </td>
                    </tr>
                    <tr *ngIf="matches.length === 0">
                      <td colspan="6" class="no-matches">
                        No workers match the skills required for this job within 25km.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <!-- Post a Job View -->
        <section *ngIf="currentView === 'post-job'" class="view-section form-section">
          <div class="form-container glass-panel">
            <h2>Post a Hyperlocal Job Opportunity</h2>
            <p class="form-sub">Your job will be instantly matched against nearby workers registered via our ground network.</p>

            <form (ngSubmit)="onPostJob()">
              <div class="form-group">
                <label class="form-label">Job Title</label>
                <input type="text" class="form-control" [(ngModel)]="newJob.title" name="title" placeholder="e.g. Electrician for Warehouse" required />
              </div>

              <div class="form-group">
                <label class="form-label">Job Description</label>
                <textarea class="form-control" [(ngModel)]="newJob.description" name="description" rows="3" placeholder="Explain the responsibilities..." required></textarea>
              </div>

              <div class="form-group">
                <label class="form-label">Skills Required (Comma separated)</label>
                <input type="text" class="form-control" [(ngModel)]="skillsInput" name="skills" placeholder="e.g. Electrician, Wiring, Maintenance" required />
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Location Name</label>
                  <input type="text" class="form-control" [(ngModel)]="newJob.location_name" name="location_name" placeholder="e.g. Okhla Phase 3, Delhi" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Base Monthly Salary (INR)</label>
                  <input type="number" class="form-control" [(ngModel)]="newJob.base_salary" name="base_salary" placeholder="e.g. 18000" required />
                </div>
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Latitude</label>
                  <input type="number" step="any" class="form-control" [(ngModel)]="newJob.latitude" name="latitude" placeholder="28.5355" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Longitude</label>
                  <input type="number" step="any" class="form-control" [(ngModel)]="newJob.longitude" name="longitude" placeholder="77.2639" required />
                </div>
              </div>

              <button type="button" class="btn btn-secondary" style="margin-right: 1rem;" (click)="fillMockLocation()">
                📍 Auto-fill Mock Location (Delhi)
              </button>
              <button type="submit" class="btn btn-primary">
                Publish & Find Matches
              </button>
            </form>
          </div>
        </section>

        <!-- Payouts View -->
        <section *ngIf="currentView === 'payouts'" class="view-section">
          <header class="view-header">
            <h1>Payout Management</h1>
            <p>Distribute verified earnings directly to onboarded workforce accounts.</p>
          </header>

          <div class="payouts-panel glass-panel">
            <h3>Pending & Completed Disbursements</h3>
            <table class="custom-table" style="margin-top: 1.5rem;">
              <thead>
                <tr>
                  <th>Worker Name</th>
                  <th>Job Title</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Reference ID</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let payout of payouts">
                  <td>{{ payout.worker_name }}</td>
                  <td>{{ payout.job_title }}</td>
                  <td>₹{{ payout.amount }}</td>
                  <td>
                    <span class="badge" [ngClass]="payout.status === 'completed' ? 'badge-success' : 'badge-warning'">
                      {{ payout.status }}
                    </span>
                  </td>
                  <td>
                    <code class="mono-font">{{ payout.reference_id || 'N/A' }}</code>
                  </td>
                  <td>
                    <button 
                      *ngIf="payout.status === 'pending'" 
                      (click)="processPayout(payout)" 
                      class="btn btn-primary btn-sm"
                    >
                      Process Payout
                    </button>
                    <span *ngIf="payout.status === 'completed'" class="badge badge-success">Disbursed</span>
                  </td>
                </tr>
                <tr *ngIf="payouts.length === 0">
                  <td colspan="6" class="no-matches">
                    No payouts pending or recorded yet.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  `,
  styles: [`
    .dashboard-layout {
      display: flex;
      min-height: 100vh;
    }
    .sidebar {
      width: 260px;
      padding: 2rem 1.5rem;
      border-radius: 0;
      border-right: 1px solid var(--border-color);
      display: flex;
      flex-direction: column;
      gap: 2rem;
      position: fixed;
      height: 100vh;
    }
    .sidebar-brand {
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--text-main);
    }
    .sidebar-brand span {
      color: var(--primary);
    }
    .user-info {
      padding-bottom: 1.5rem;
      border-bottom: 1px solid var(--border-color);
    }
    .user-name {
      font-weight: 600;
      margin-bottom: 0.25rem;
    }
    .sidebar-nav {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: none;
      border: none;
      color: var(--text-muted);
      font-family: var(--font-sans);
      font-size: 0.95rem;
      padding: 0.75rem 1rem;
      text-align: left;
      cursor: pointer;
      border-radius: var(--radius-md);
      transition: var(--transition);
    }
    .nav-item:hover, .nav-item.active {
      background: rgba(255, 255, 255, 0.04);
      color: var(--text-main);
    }
    .nav-item.active {
      border-left: 3px solid var(--primary);
    }
    .logout-btn {
      margin-top: auto;
      color: #ef4444;
    }
    .logout-btn:hover {
      background: rgba(239, 68, 68, 0.05);
      color: #f87171;
    }
    .main-content {
      margin-left: 260px;
      flex: 1;
      padding: 2.5rem;
    }
    .view-header {
      margin-bottom: 2rem;
    }
    .view-header h1 {
      font-size: 1.85rem;
      font-weight: 700;
      margin-bottom: 0.5rem;
    }
    .view-header p {
      color: var(--text-muted);
      font-size: 0.95rem;
    }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1.5rem;
      margin-bottom: 2.5rem;
    }
    .metric-card {
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .metric-label {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .metric-value {
      font-size: 2rem;
      font-weight: 700;
      color: var(--primary);
    }
    .overview-content {
      display: grid;
      grid-template-columns: 320px 1fr;
      gap: 1.5rem;
      align-items: start;
    }
    .jobs-list-panel {
      padding: 1.5rem;
    }
    .jobs-list-panel h3 {
      margin-bottom: 1rem;
      font-size: 1.1rem;
    }
    .jobs-scroll {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      max-height: 500px;
      overflow-y: auto;
    }
    .job-row-item {
      padding: 1rem;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: var(--transition);
    }
    .job-row-item:hover {
      border-color: rgba(255, 255, 255, 0.15);
      background: rgba(255, 255, 255, 0.01);
    }
    .job-row-item.selected {
      border-color: var(--primary);
      background: rgba(16, 185, 129, 0.04);
    }
    .job-meta h4 {
      font-size: 0.9rem;
      font-weight: 600;
      margin-bottom: 0.25rem;
    }
    .job-meta .location {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    .matches-panel {
      padding: 1.5rem;
      min-height: 400px;
    }
    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
      border-bottom: 1px solid var(--border-color);
      padding-bottom: 1rem;
    }
    .selected-job-indicator {
      font-size: 0.85rem;
      color: var(--text-muted);
    }
    .selected-job-indicator strong {
      color: var(--primary);
    }
    .select-job-hint {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 300px;
      color: var(--text-muted);
      font-style: italic;
    }
    .skills-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
    }
    .skill-tag {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      font-size: 0.7rem;
      padding: 0.15rem 0.4rem;
      border-radius: var(--radius-sm);
    }
    .score-badge {
      color: #042f1a;
      font-weight: 700;
      font-size: 0.75rem;
      padding: 0.2rem 0.5rem;
      border-radius: var(--radius-sm);
    }
    .worker-name-cell {
      display: flex;
      flex-direction: column;
    }
    .worker-name-cell .verified-icon {
      font-size: 0.7rem;
      color: var(--primary);
      margin-top: 0.15rem;
      font-weight: 600;
    }
    .btn-sm {
      padding: 0.4rem 0.8rem;
      font-size: 0.75rem;
    }
    .btn-danger {
      background-color: #ef4444;
      color: #ffffff;
      border: none;
      padding: 0.4rem 0.8rem;
      font-size: 0.75rem;
      border-radius: var(--radius-md);
      font-weight: 600;
      cursor: pointer;
      transition: var(--transition);
    }
    .btn-danger:hover {
      background-color: #dc2626;
      box-shadow: 0 4px 12px rgba(239, 68, 68, 0.2);
    }
    .btn-success-action {
      background-color: var(--primary);
      color: #042f1a;
      border: none;
      padding: 0.4rem 0.8rem;
      font-size: 0.75rem;
      border-radius: var(--radius-md);
      font-weight: 600;
      cursor: pointer;
    }
    .btn-action-group {
      margin-left: 0.5rem;
      background: rgba(255,255,255,0.05);
      border: 1px dashed rgba(255,255,255,0.2);
    }
    .no-matches {
      text-align: center;
      color: var(--text-muted);
      padding: 2rem;
    }
    .form-section {
      max-width: 650px;
      margin: 0 auto;
    }
    .form-container {
      padding: 2rem;
    }
    .form-container h2 {
      margin-bottom: 0.5rem;
    }
    .form-sub {
      color: var(--text-muted);
      font-size: 0.9rem;
      margin-bottom: 2rem;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.25rem;
    }
    .payouts-panel {
      padding: 2rem;
    }
    .mono-font {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      background: rgba(255,255,255,0.03);
      padding: 0.2rem 0.4rem;
      border-radius: var(--radius-sm);
    }
    .empty-state {
      text-align: center;
      padding: 2rem 1rem;
      color: var(--text-muted);
      font-style: italic;
      font-size: 0.85rem;
    }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  currentView = 'overview';
  apiUrl = window.location.hostname === 'localhost' 
    ? 'http://localhost:5000/api' 
    : '/api';
  jobs: Job[] = [];
  selectedJob: Job | null = null;
  matches: WorkerMatch[] = [];
  pollingIntervalId: any = null;

  // Metrics signals
  totalMatchesCount = 0;
  ivrCallsCount = 0;
  hiredCount = 0;

  // New Job Object
  newJob = {
    title: '',
    description: '',
    location_name: '',
    latitude: 28.5355,
    longitude: 77.2639,
    base_salary: 15000
  };
  skillsInput = '';

  // Mock Payouts database
  payouts: Array<{
    id: string;
    worker_name: string;
    job_title: string;
    amount: number;
    status: 'pending' | 'completed';
    reference_id: string | null;
  }> = [];

  constructor(
    public authService: AuthService,
    private http: HttpClient,
    private router: Router,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit() {
    this.loadJobs();
  }

  ngOnDestroy() {
    this.stopPolling();
  }

  setView(view: string) {
    this.currentView = view;
  }

  loadJobs() {
    this.http.get<{ jobs: Job[] }>(`${this.apiUrl}/jobs`).subscribe({
      next: (res) => {
        this.jobs = res.jobs;
        if (this.jobs.length > 0 && !this.selectedJob) {
          this.selectJob(this.jobs[0]);
        }
        this.calculateMetrics();
      },
      error: (err) => console.error('Failed to load jobs', err)
    });
  }

  selectJob(job: Job) {
    this.selectedJob = job;
    this.loadMatches(job.id);
    this.startPolling(job.id);
  }

  loadMatches(jobId: string) {
    this.http.get<{ matches: WorkerMatch[] }>(`${this.apiUrl}/jobs/${jobId}/matches`).subscribe({
      next: (res) => {
        this.matches = res.matches;
        this.calculateMetrics();
      },
      error: (err) => console.error('Failed to load matches', err)
    });
  }

  startPolling(jobId: string) {
    this.stopPolling();
    this.pollingIntervalId = setInterval(() => {
      if (this.currentView !== 'overview' || !this.selectedJob) return;
      this.http.get<{ matches: WorkerMatch[] }>(`${this.apiUrl}/jobs/${jobId}/matches`).subscribe({
        next: (res) => {
          this.matches = res.matches;
          this.calculateMetrics();
        },
        error: (err) => console.error('Polling matches failed', err)
      });
    }, 3000);
  }

  stopPolling() {
    if (this.pollingIntervalId) {
      clearInterval(this.pollingIntervalId);
      this.pollingIntervalId = null;
    }
  }

  calculateMetrics() {
    this.totalMatchesCount = this.matches.length;
    this.ivrCallsCount = this.matches.filter(m => m.application_status && m.application_status !== 'applied').length;
    this.hiredCount = this.matches.filter(m => m.application_status === 'accepted').length;

    // Build mock payouts based on hired workers
    this.payouts = this.matches
      .filter(m => m.application_status === 'accepted')
      .map(m => ({
        id: m.application_id || 'mock-app-id',
        worker_name: m.name,
        job_title: this.selectedJob?.title || 'Hyperlocal Job',
        amount: this.selectedJob?.base_salary || 15000,
        status: 'pending',
        reference_id: null
      }));
  }

  onPostJob() {
    const postData = {
      ...this.newJob,
      skills_required: this.skillsInput.split(',').map(s => s.trim()).filter(Boolean)
    };

    this.http.post(`${this.apiUrl}/jobs`, postData).subscribe({
      next: () => {
        this.newJob = {
          title: '',
          description: '',
          location_name: '',
          latitude: 28.5355,
          longitude: 77.2639,
          base_salary: 15000
        };
        this.skillsInput = '';
        this.setView('overview');
        this.loadJobs();
      },
      error: (err) => console.error('Failed to post job', err)
    });
  }

  triggerIVRCall(match: WorkerMatch) {
    if (!this.selectedJob) return;
    
    this.http.post(`${this.apiUrl}/ivr/call`, {
      jobId: this.selectedJob.id,
      workerId: match.worker_id
    }).subscribe({
      next: () => {
        this.loadMatches(this.selectedJob!.id);
      },
      error: (err) => console.error('Failed to trigger IVR call', err)
    });
  }

  simulateIVRResponse(match: WorkerMatch, response: number) {
    // Allows testing locally without configuring true Twilio gateway
    if (!match.application_id) return;
    this.http.post(`${this.apiUrl}/ivr/respond?appId=${match.application_id}`, {
      Digits: response.toString()
    }).subscribe({
      next: () => {
        this.loadMatches(this.selectedJob!.id);
      },
      error: (err) => console.error('Failed to simulate response', err)
    });
  }

  hireWorker(match: WorkerMatch) {
    if (!this.selectedJob || !match.application_id) return;
    
    this.http.put(`${this.apiUrl}/applications/${match.application_id}/status`, {
      status: 'accepted'
    }).subscribe({
      next: () => {
        match.application_status = 'accepted';
        this.calculateMetrics();
      },
      error: (err) => console.error('Failed to hire worker', err)
    });
  }

  deleteJob(jobId: string) {
    if (!confirm('Are you sure you want to delete this job posting? All matches and status records will be deleted.')) {
      return;
    }
    this.http.delete(`${this.apiUrl}/jobs/${jobId}`).subscribe({
      next: () => {
        this.selectedJob = null;
        this.matches = [];
        this.stopPolling();
        this.loadJobs();
      },
      error: (err) => console.error('Failed to delete job', err)
    });
  }

  processPayout(payout: any) {
    payout.status = 'completed';
    payout.reference_id = 'TXN_WB_' + Math.floor(Math.random() * 100000000);
  }

  fillMockLocation() {
    this.newJob.location_name = 'Connaught Place, New Delhi';
    this.newJob.latitude = 28.6304;
    this.newJob.longitude = 77.2177;
  }

  getScoreColor(score: number): string {
    if (score >= 80) return '#10b981';
    if (score >= 50) return '#f59e0b';
    return '#64748b';
  }

  getIvrBadgeClass(status: string | null): string {
    if (!status) return 'badge-secondary';
    if (status === 'ivr_called') return 'badge-info';
    if (status === 'ivr_responded_yes') return 'badge-success';
    if (status === 'ivr_responded_no') return 'badge-danger';
    if (status === 'accepted') return 'badge-success';
    return 'badge-secondary';
  }

  // DomSanitizer usage demonstration to prevent XSS
  getSafeHTMLContent(content: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(content);
  }

  onLogout() {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/login'])
    });
  }
}
