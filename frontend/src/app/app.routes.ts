import { Routes } from '@angular/router';
import { LoginComponent } from './features/auth/login.component';
import { DashboardComponent } from './features/employer/dashboard/dashboard.component';
import { AssociatePortalComponent } from './features/associate/portal.component';
import { UnauthorizedComponent } from './features/unauthorized/unauthorized.component';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { 
    path: 'employer', 
    component: DashboardComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['employer'] }
  },
  { 
    path: 'associate', 
    component: AssociatePortalComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['associate'] }
  },
  { path: 'unauthorized', component: UnauthorizedComponent },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' }
];
