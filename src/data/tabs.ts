// Made when first needed: the pages are also built on a computer, where an open channel would never let it finish.
let line: BroadcastChannel | null | undefined;
const channel = () => (line ??= typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('workout-logger'));

/** Lets other open tabs know that something was saved. */
export const tellTabs = () => channel()?.postMessage('saved');

/** Runs whenever another tab saved something. Gives back a way to stop. */
export const onOtherTab = (run: () => void): (() => void) => {
  const c = channel();
  c?.addEventListener('message', run);
  return () => c?.removeEventListener('message', run);
};
