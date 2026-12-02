import PatternBrowser from './PatternBrowser.tsx';
import NewPatternButton from './NewPatternButton.tsx';

// Alle ontwerpen van iedereen, met de knop om zelf een nieuw patroon te beginnen. Zoeken,
// filteren, sorteren en per pagina laden doet de server (zie useDesignSearch): dit kunnen er
// veel worden.
const newPatternAction = <NewPatternButton />;

const Homepage = () => <PatternBrowser serverSide actions={newPatternAction} />;

export default Homepage;
