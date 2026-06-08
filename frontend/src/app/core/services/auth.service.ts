import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError, throwError, map } from 'rxjs';

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: 'employer' | 'associate' | 'worker';
  skills?: string[];
  languages?: string[];
  latitude?: number;
  longitude?: number;
  verified?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = window.location.hostname === 'localhost' 
    ? 'http://localhost:5000/api' 
    : '/api';

  // Angular Signal to store current user state (reactive)
  currentUser = signal<User | null>(null);

  constructor(private http: HttpClient) {}

  register(userData: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/auth/register`, userData).pipe(
      tap(response => {
        if (response.user) {
          this.currentUser.set(response.user);
        }
      }),
      catchError(err => throwError(() => err.error || new Error('Registration failed.')))
    );
  }

  login(credentials: { phone: string; password: string }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/auth/login`, credentials).pipe(
      tap(response => {
        if (response.user) {
          this.currentUser.set(response.user);
        }
      }),
      catchError(err => throwError(() => err.error || new Error('Login failed.')))
    );
  }

  logout(): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/auth/logout`, {}).pipe(
      tap(() => {
        this.currentUser.set(null);
      }),
      catchError(err => throwError(() => err.error || new Error('Logout failed.')))
    );
  }

  loadCurrentUser(): Observable<User> {
    return this.http.get<{ user: User }>(`${this.apiUrl}/auth/me`).pipe(
      map(res => {
        this.currentUser.set(res.user);
        return res.user;
      }),
      catchError(err => {
        this.currentUser.set(null);
        return throwError(() => err.error || new Error('Failed to load profile.'));
      })
    );
  }

  isAuthenticated(): boolean {
    return this.currentUser() !== null;
  }

  hasRole(roles: string[]): boolean {
    const user = this.currentUser();
    return user !== null && roles.includes(user.role);
  }
}
