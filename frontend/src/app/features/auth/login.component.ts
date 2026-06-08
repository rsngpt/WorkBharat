import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-wrapper">
      <div class="brand-section">
        <div class="logo">Work<span>Bharat</span></div>
        <p class="tagline">Voice-First Hyperlocal Workforce Platform</p>
      </div>

      <div class="login-container glass-panel">
        <div class="tabs">
          <button [class.active]="isLoginTab" (click)="toggleTab(true)">Login</button>
          <button [class.active]="!isLoginTab" (click)="toggleTab(false)">Register</button>
        </div>

        <div *ngIf="errorMsg" class="error-alert">
          {{ errorMsg }}
        </div>
        <div *ngIf="successMsg" class="success-alert">
          {{ successMsg }}
        </div>

        <!-- Login Form -->
        <form *ngIf="isLoginTab" (ngSubmit)="onLogin()" #loginForm="ngForm">
          <div class="form-group">
            <label class="form-label" for="login-phone">Phone Number</label>
            <input 
              type="text" 
              id="login-phone" 
              class="form-control" 
              placeholder="e.g. +919876543210" 
              [(ngModel)]="loginData.phone" 
              name="phone" 
              required
              #phoneInput="ngModel"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="login-password">Password</label>
            <input 
              type="password" 
              id="login-password" 
              class="form-control" 
              placeholder="••••••••" 
              [(ngModel)]="loginData.password" 
              name="password" 
              required
            />
          </div>

          <button type="submit" class="btn btn-primary w-full" [disabled]="!loginForm.valid">
            Login to Dashboard
          </button>
        </form>

        <!-- Registration Form -->
        <form *ngIf="!isLoginTab" (ngSubmit)="onRegister()" #registerForm="ngForm">
          <div class="form-group">
            <label class="form-label" for="reg-name">Full Name</label>
            <input 
              type="text" 
              id="reg-name" 
              class="form-control" 
              placeholder="e.g. Shyam Logistics" 
              [(ngModel)]="registerData.name" 
              name="name" 
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="reg-phone">Phone Number</label>
            <input 
              type="text" 
              id="reg-phone" 
              class="form-control" 
              placeholder="e.g. +919876543210" 
              [(ngModel)]="registerData.phone" 
              name="phone" 
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="reg-email">Email Address (Optional)</label>
            <input 
              type="email" 
              id="reg-email" 
              class="form-control" 
              placeholder="e.g. shyam@logistics.com" 
              [(ngModel)]="registerData.email" 
              name="email"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="reg-password">Password</label>
            <input 
              type="password" 
              id="reg-password" 
              class="form-control" 
              placeholder="Min 6 characters" 
              [(ngModel)]="registerData.password" 
              name="password" 
              minlength="6"
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="reg-role">I want to register as</label>
            <select id="reg-role" class="form-control" [(ngModel)]="registerData.role" name="role" required>
              <option value="employer">Employer (Hire workers)</option>
              <option value="associate">Ground Support Associate (Onboard workers)</option>
            </select>
          </div>

          <button type="submit" class="btn btn-primary w-full" [disabled]="!registerForm.valid">
            Create Account
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .login-wrapper {
      max-width: 450px;
      margin: 80px auto;
      padding: 1rem;
    }
    .brand-section {
      text-align: center;
      margin-bottom: 2rem;
    }
    .logo {
      font-size: 2.5rem;
      font-weight: 700;
      letter-spacing: -0.05em;
      color: var(--text-main);
    }
    .logo span {
      color: var(--primary);
    }
    .tagline {
      font-size: 0.9rem;
      color: var(--text-muted);
      margin-top: 0.5rem;
    }
    .login-container {
      padding: 2rem;
    }
    .tabs {
      display: flex;
      border-bottom: 1px solid var(--border-color);
      margin-bottom: 2rem;
      gap: 1rem;
    }
    .tabs button {
      flex: 1;
      background: none;
      border: none;
      color: var(--text-muted);
      font-size: 1rem;
      font-weight: 600;
      padding: 0.75rem;
      cursor: pointer;
      border-bottom: 2px solid transparent;
      transition: var(--transition);
    }
    .tabs button.active {
      color: var(--primary);
      border-bottom-color: var(--primary);
    }
    .w-full {
      width: 100%;
      margin-top: 1rem;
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
export class LoginComponent {
  isLoginTab = true;
  errorMsg = '';
  successMsg = '';

  loginData = {
    phone: '',
    password: ''
  };

  registerData = {
    name: '',
    phone: '',
    email: '',
    password: '',
    role: 'employer'
  };

  constructor(private authService: AuthService, private router: Router) {}

  toggleTab(isLogin: boolean) {
    this.isLoginTab = isLogin;
    this.errorMsg = '';
    this.successMsg = '';
  }

  onLogin() {
    this.errorMsg = '';
    this.authService.login(this.loginData).subscribe({
      next: (res) => {
        this.successMsg = 'Login successful!';
        if (res.user.role === 'employer') {
          this.router.navigate(['/employer']);
        } else if (res.user.role === 'associate') {
          this.router.navigate(['/associate']);
        } else {
          this.router.navigate(['/unauthorized']);
        }
      },
      error: (err) => {
        this.errorMsg = err.error || 'Invalid phone or password.';
      }
    });
  }

  onRegister() {
    this.errorMsg = '';
    this.authService.register(this.registerData).subscribe({
      next: (res) => {
        this.successMsg = 'Registration successful! Accessing portal...';
        setTimeout(() => {
          if (res.user.role === 'employer') {
            this.router.navigate(['/employer']);
          } else if (res.user.role === 'associate') {
            this.router.navigate(['/associate']);
          }
        }, 1500);
      },
      error: (err) => {
        this.errorMsg = err.error || 'Registration failed. Verify details.';
      }
    });
  }
}
