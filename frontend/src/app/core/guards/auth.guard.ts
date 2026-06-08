import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { catchError, map, of } from 'rxjs';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // If user state is already loaded, check authentication
  if (authService.isAuthenticated()) {
    return true;
  }

  // Otherwise, attempt to load profile (in case page was refreshed)
  return authService.loadCurrentUser().pipe(
    map(() => true),
    catchError(() => {
      // Not logged in, redirect to login
      router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
      return of(false);
    })
  );
};
