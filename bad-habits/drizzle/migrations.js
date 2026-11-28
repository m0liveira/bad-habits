import journal from './meta/_journal.json';
import m0000 from './0000_organic_taskmaster.sql';
import m0001 from './0001_decision_seq.sql';
import m0002 from './0002_backfill_decision_seq.sql';
import m0003 from './0003_even_molecule_man.sql';
import m0004 from './0004_backfill_habit_icon.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004
    }
  }
  