interface EntryActions {
  append: (key: string) => void;
  save: () => void;
  close: () => void;
}

export function handleEntryKey(event: KeyboardEvent, actions: EntryActions) {
  if (event.isComposing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === 'Escape') {
    actions.close();
    return;
  }
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return;

  if (/^[0-9.+=-]$/.test(event.key)) actions.append(event.key);
  else if (event.key === 'Backspace') actions.append('⌫');
  else if (event.key === 'Enter') {
    if (!event.repeat) actions.save();
  } else return;
  event.preventDefault();
}
