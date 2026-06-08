import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Clone the request to add withCredentials: true so the HttpOnly JWT cookie is sent
  const modifiedReq = req.clone({
    withCredentials: true
  });
  
  return next(modifiedReq);
};
