import { Checker } from '../ui/checker.ts';
import { takeIncoming } from './handover.ts';

const checker = new Checker(document.getElementById('checker')!);
checker.t.page();

const id = location.hash.slice(1);
if (id) {
  history.replaceState(history.state, '', location.pathname);
  void takeIncoming(id).then((incoming) => incoming && checker.open(incoming));
}
