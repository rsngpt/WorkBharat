import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-associate-portal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="associate-layout">
      <!-- Sidebar -->
      <aside class="sidebar glass-panel">
        <div class="sidebar-brand">Work<span>Bharat</span></div>
        <div class="user-info">
          <p class="user-name">{{ authService.currentUser()?.name }}</p>
          <span class="badge badge-info">Associate</span>
        </div>
        <nav class="sidebar-nav">
          <button class="nav-item active">
            <i class="icon">⌂</i> Onboard Worker
          </button>
          <button class="nav-item logout-btn" (click)="onLogout()">
            <i class="icon">⎋</i> Logout
          </button>
        </nav>
      </aside>

      <!-- Main Panel -->
      <main class="main-content">
        <div class="form-wrapper glass-panel">
          <h2>Register Offline Worker</h2>
          <p class="form-sub">Onboard offline workers directly. They will receive an automated IVR verification call to confirm details.</p>

          <div *ngIf="successMsg" class="success-alert">
            {{ successMsg }}
          </div>
          <div *ngIf="errorMsg" class="error-alert">
            {{ errorMsg }}
          </div>

          <form (ngSubmit)="onOnboardWorker()" #onboardForm="ngForm">
            <!-- Full Name -->
            <div class="form-group">
              <label class="form-label" for="worker-name">Worker Full Name</label>
              <input 
                type="text" 
                id="worker-name" 
                class="form-control" 
                placeholder="e.g. Ajeet Kumar" 
                [(ngModel)]="workerData.name" 
                name="name" 
                required
              />
            </div>

            <!-- Phone Number -->
            <div class="form-group">
              <label class="form-label" for="worker-phone">Mobile Number</label>
              <input 
                type="text" 
                id="worker-phone" 
                class="form-control" 
                placeholder="e.g. +919876543210" 
                [(ngModel)]="workerData.phone" 
                name="phone" 
                required
              />
            </div>

            <!-- Primary Skill -->
            <div class="form-group">
              <label class="form-label" for="worker-skill">Primary Skill</label>
              <select id="worker-skill" class="form-control" [(ngModel)]="workerData.skills[0]" name="skill" required>
                <option value="" disabled selected>Select worker skill</option>
                <option value="Electrician">Electrician</option>
                <option value="Plumber">Plumber</option>
                <option value="Construction Worker">Construction Worker</option>
                <option value="Driver">Driver / Delivery Agent</option>
                <option value="Security Guard">Security Guard</option>
                <option value="Housekeeping">Housekeeping / Maid</option>
              </select>
            </div>

            <!-- Location Finder -->
            <div class="form-group location-group">
              <label class="form-label">Worker Location</label>
              <div class="gps-field-wrap">
                <input 
                  type="text" 
                  class="form-control" 
                  placeholder="Latitude, Longitude" 
                  [value]="getLocationText()"
                  readonly
                />
                <button type="button" class="btn btn-secondary" (click)="detectGPSLocation()">
                  📍 Detect GPS Location
                </button>
              </div>
              <span class="location-status" *ngIf="locationStatus">{{ locationStatus }}</span>
            </div>

            <!-- Language Selection -->
            <div class="form-group">
              <label class="form-label">Languages Spoken</label>
              <div class="languages-grid">
                <label *ngFor="let lang of availableLanguages" class="checkbox-label">
                  <input 
                    type="checkbox" 
                    [checked]="workerData.languages.includes(lang)" 
                    (change)="toggleLanguage(lang)"
                  />
                  {{ lang }}
                </label>
              </div>
            </div>

            <!-- ID Verification -->
            <div class="form-group">
              <label class="form-label">ID Document Verification</label>
              <div class="upload-box-placeholder">
                <div class="icon">📷</div>
                <button type="button" class="btn btn-secondary btn-sm" (click)="simulateIDUpload()">
                  {{ idUploaded ? 'ID Uploaded ✓' : 'Capture ID Document' }}
                </button>
              </div>
            </div>

            <button 
              type="submit" 
              class="btn btn-primary w-full" 
              [disabled]="!onboardForm.valid || workerData.skills[0] === ''"
            >
              Onboard & Send Verification Call
            </button>
          </form>
        </div>
      </main>
    </div>
  `,
  styles: [`
    .associate-layout {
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
      display: flex;
      justify-content: center;
      align-items: flex-start;
    }
    .form-wrapper {
      width: 100%;
      max-width: 600px;
      padding: 2.5rem;
    }
    .form-wrapper h2 {
      margin-bottom: 0.5rem;
    }
    .form-sub {
      color: var(--text-muted);
      font-size: 0.9rem;
      margin-bottom: 2rem;
      line-height: 1.5;
    }
    .gps-field-wrap {
      display: flex;
      gap: 1rem;
    }
    .location-status {
      font-size: 0.8rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }
    .languages-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.75rem;
      background: rgba(10, 11, 15, 0.4);
      padding: 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-color);
    }
    .checkbox-label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.875rem;
      cursor: pointer;
    }
    .upload-box-placeholder {
      border: 1px dashed var(--border-color);
      border-radius: var(--radius-md);
      padding: 1.5rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      background: rgba(255,255,255,0.01);
    }
    .upload-box-placeholder .icon {
      font-size: 1.75rem;
    }
    .w-full {
      width: 100%;
      margin-top: 1.5rem;
    }
    .error-alert {
      background-color: rgba(239, 68, 68, 0.1);
      border: 1px solid var(--error);
      color: #f87171;
      padding: 0.75rem;
      border-radius: var(--radius-md);
      font-size: 0.875rem;
      margin-bottom: 1.5rem;
    }
    .success-alert {
      background-color: rgba(16, 185, 129, 0.1);
      border: 1px solid var(--success);
      color: #34d399;
      padding: 0.75rem;
      border-radius: var(--radius-md);
      font-size: 0.875rem;
      margin-bottom: 1.5rem;
    }
  `]
})
export class AssociatePortalComponent {
  apiUrl = window.location.hostname === 'localhost' 
    ? 'http://localhost:5000/api' 
    : '/api';
  successMsg = '';
  errorMsg = '';
  locationStatus = '';
  idUploaded = false;

  availableLanguages = ['Hindi', 'English', 'Punjabi', 'Bengali', 'Marathi', 'Tamil', 'Telugu'];

  workerData = {
    name: '',
    phone: '',
    skills: [''],
    languages: ['Hindi'],
    latitude: 28.5355,
    longitude: 77.2639
  };

  constructor(
    public authService: AuthService,
    private http: HttpClient,
    private router: Router
  ) {}

  detectGPSLocation() {
    this.locationStatus = 'Detecting position...';
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          this.workerData.latitude = position.coords.latitude;
          this.workerData.longitude = position.coords.longitude;
          this.locationStatus = `GPS Lock acquired: ${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`;
        },
        (error) => {
          console.warn('Geolocation failed, falling back to mock CP Delhi location', error);
          this.workerData.latitude = 28.6304;
          this.workerData.longitude = 77.2177;
          this.locationStatus = 'GPS Timeout. Defaulted to Delhi Connaught Place coordinates.';
        },
        { timeout: 6000 }
      );
    } else {
      this.locationStatus = 'Geolocation not supported. Defaulted to Delhi.';
    }
  }

  getLocationText(): string {
    return `${this.workerData.latitude.toFixed(4)}, ${this.workerData.longitude.toFixed(4)}`;
  }

  toggleLanguage(lang: string) {
    const idx = this.workerData.languages.indexOf(lang);
    if (idx > -1) {
      this.workerData.languages.splice(idx, 1);
    } else {
      this.workerData.languages.push(lang);
    }
  }

  simulateIDUpload() {
    this.idUploaded = true;
  }

  onOnboardWorker() {
    this.errorMsg = '';
    this.successMsg = '';

    this.http.post(`${this.apiUrl}/workers`, this.workerData).subscribe({
      next: () => {
        this.successMsg = 'Worker successfully onboarded and verified!';
        // Reset form
        this.workerData = {
          name: '',
          phone: '',
          skills: [''],
          languages: ['Hindi'],
          latitude: 28.5355,
          longitude: 77.2639
        };
        this.idUploaded = false;
        this.locationStatus = '';
      },
      error: (err: any) => {
        this.errorMsg = err.error?.error || 'Failed to onboard worker. Verify details.';
      }
    });
  }

  onLogout() {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/login'])
    });
  }
}
