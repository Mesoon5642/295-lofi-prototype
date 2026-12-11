import { Link } from 'react-router'
import Icon from './Icon.jsx'

// The parts of the grown-up area. Each is a section of /parent (its id is the hash);
// the facilitator console counts as Usability testing, a child's report as Children.
const GROWN_UP_SECTIONS = [
  { id: 'children', label: 'Children', icon: 'people' },
  { id: 'testing', label: 'Usability testing', icon: 'clipboard' },
  { id: 'demo', label: 'Demo data', icon: 'trash' },
  { id: 'device', label: 'This device', icon: 'device' },
]

// Layout for every grown-up screen (/parent, /parent/:childId, /facilitator): a side
// menu with the app name, who is signed in, the sections, and a way back to the
// child (or to Who's playing?), then the screen itself, which brings its own <main>.
// `current`: the section shown as the current page. `playingName`: the child playing
// on this device, if any. `onBack` leaves the grown-up area.
export default function GrownUpShell({ username, current, playingName, onBack, children }) {
  return (
    <div className="grown-up">
      <nav className="side-menu" aria-label="Grown-up area">
        <div className="side-menu__app">
          <p className="side-menu__name">Match the Word</p>
          <p className="side-menu__who">Grown-up area, signed in as {username}</p>
        </div>
        <ul className="side-menu__links">
          {GROWN_UP_SECTIONS.map((section) => (
            <li key={section.id}>
              <Link
                to={`/parent#${section.id}`}
                className="side-menu__link"
                aria-current={current === section.id ? 'page' : undefined}
              >
                <Icon name={section.icon} size={22} />
                <span>{section.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn--primary side-menu__back" onClick={onBack}>
          <Icon name={playingName ? 'play' : 'people'} size={22} />
          <span>{playingName ? `Back to ${playingName}’s games` : 'Choose who’s playing'}</span>
        </button>
      </nav>
      {children}
    </div>
  )
}
