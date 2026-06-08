import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="unauthorized-container glass-panel">
      <h1>403 - Access Denied</h1>
      <p>You do not have the required permissions to view this page.</p>
      <button class="btn btn-primary" routerLink="/login">Back to Login</button>
    </div>
  `,
  styles: [`
    .unauthorized-container {
      max-width: 400px;
      margin: 100px auto;
      padding: 2.5rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      align-items: center;
    }
    h1 {
      font-size: 2rem;
      color: var(--error);
    }
    p {
      color: var(--text-muted);
      font-size: 0.95rem;
      line-height: 1.5;
    }
  `]
})
export class UnauthorizedComponent {}
