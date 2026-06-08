import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const expectedRoles = route.data?.['roles'] as Array<'employer' | 'associate' | 'worker'>;
  
  if (!authService.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }

  const currentUser = authService.currentUser();
  if (currentUser && expectedRoles.includes(currentUser.role)) {
    return true;
  }

  // Unauthorized role, redirect to appropriate home
  console.warn(`Access denied. User role: ${currentUser?.role}. Expected: ${expectedRoles}`);
  router.navigate(['/unauthorized']);
  return false;
};
