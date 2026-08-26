import React, { useMemo } from 'react';
import {
  Link as WouterLink,
  Redirect,
  Route as WouterRoute,
  Router,
  Switch,
  useLocation,
} from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

export function BrowserRouter({ children }) {
  return <Router>{children}</Router>;
}

export function MemoryRouter({ children, initialEntries = ['/'], initialIndex = 0 }) {
  const initialPath = initialEntries[Math.min(
    Math.max(initialIndex, 0), Math.max(initialEntries.length - 1, 0)
  )] || '/';
  const memory = useMemo(() => memoryLocation({ path: initialPath }), [initialPath]);
  return <Router hook={memory.hook}>{children}</Router>;
}

export function Routes({ children, location }) {
  return <Switch location={location}>{children}</Switch>;
}

export function Route({ element, children, ...routeProps }) {
  return (
    <WouterRoute {...routeProps}>
      {element !== undefined ? element : children}
    </WouterRoute>
  );
}

export function Navigate({ to, replace = false, state }) {
  return <Redirect to={to} replace={replace} state={state} />;
}

export function Link({ to, children, ...props }) {
  return <WouterLink to={to} {...props}>{children}</WouterLink>;
}

export function NavLink({ to, className, children, end = false, ...props }) {
  const [location] = useLocation();
  const normalizedTarget = to !== '/' && to.endsWith('/') ? to.slice(0, -1) : to;
  const isActive = location === normalizedTarget
    || (!end && normalizedTarget !== '/'
      && location.startsWith(`${normalizedTarget}/`));
  const activeClassName = typeof className === 'function'
    ? className({ isActive })
    : className;
  return (
    <WouterLink to={to} className={activeClassName}
      aria-current={isActive ? 'page' : undefined} {...props}>
      {typeof children === 'function' ? children({ isActive }) : children}
    </WouterLink>
  );
}
