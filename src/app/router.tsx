import { createBrowserRouter } from 'react-router-dom';
import { RouteError } from './RouteError';

export const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <RouteError />,
    children: [
      { index: true, lazy: () => import('./pages/ScaffoldPage') },
      { path: '*', lazy: () => import('./pages/NotFoundPage') },
    ],
  },
]);
