import { createBrowserRouter, redirect } from 'react-router'
import {
  childLoader,
  facilitatorLoader,
  homeLoader,
  parentChildLoader,
  parentHomeLoader,
  playLoader,
  playersLoader,
  rootLoader,
  signInLoader,
  summaryLoader,
} from './routes/loaders.js'
import {
  AppLayout,
  ChildLayout,
  ErrorScreen,
  FacilitatorRoute,
  HomeRoute,
  LoadingScreen,
  ParentChildRoute,
  ParentHomeRoute,
  PlayRoute,
  PlayersRoute,
  SignInRoute,
  SummaryRoute,
} from './routes/routeComponents.jsx'

// Routes:
//   /sign-in            grown-up sign-in for this device (when signed out)
//   /players            Who's playing? (grown-up: pick a child, add one, or open the parent view)
//   /parent             parent/teacher view: every child, add a child, switch player, sign out
//   /parent/:childId    one child's results and reading settings
//   /facilitator        usability test console (?session=<id> shows that session's results)
//   /                   the child's home: a greeting and a card per game
//   /games              old address of Choose a game: redirects to /
//   /play/:roundId      a round in progress
//   /summary/:roundId   a finished round
// Grown-up screens ask for the password again when their unlock has timed out.
export const router = createBrowserRouter([
  {
    path: '/sign-in',
    loader: signInLoader,
    Component: SignInRoute,
    ErrorBoundary: ErrorScreen,
    HydrateFallback: LoadingScreen,
  },
  {
    id: 'root',
    path: '/',
    loader: rootLoader,
    Component: AppLayout,
    ErrorBoundary: ErrorScreen,
    HydrateFallback: LoadingScreen,
    children: [
      { path: 'players', loader: playersLoader, Component: PlayersRoute },
      { path: 'parent', loader: parentHomeLoader, Component: ParentHomeRoute },
      {
        path: 'parent/:childId',
        loader: parentChildLoader,
        Component: ParentChildRoute,
        // Choosing a round only changes ?round=: the rounds are already loaded.
        shouldRevalidate: ({ currentUrl, nextUrl, defaultShouldRevalidate }) =>
          currentUrl.pathname === nextUrl.pathname && currentUrl.search !== nextUrl.search
            ? false
            : defaultShouldRevalidate,
      },
      { path: 'facilitator', loader: facilitatorLoader, Component: FacilitatorRoute },
      {
        id: 'child',
        loader: childLoader,
        Component: ChildLayout,
        children: [
          { index: true, loader: homeLoader, Component: HomeRoute },
          { path: 'games', loader: () => redirect('/') },
          { path: 'play/:roundId', loader: playLoader, Component: PlayRoute },
          { path: 'summary/:roundId', loader: summaryLoader, Component: SummaryRoute },
        ],
      },
      { path: '*', loader: () => redirect('/') },
    ],
  },
])
