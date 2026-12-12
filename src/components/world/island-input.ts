export const STATION_GAP = [2.7, 1.75, 1.85, 2.35, 1.5];
/** Keys belong to the page (not the Wayfarer) only while focus sits in a real text field, a select or a dialog. */
export const TYPING_SELECTOR = "input, textarea, select, [contenteditable]:not([contenteditable='false']), dialog[open], [role='dialog']";
/** Pressable controls: Enter always stays theirs; Space only when the user tabbed onto them (a clicked HUD button never swallows the hop). */
export const PRESS_SELECTOR = "button, a[href], summary, [role='button'], [role='link'], [role='tab'], [role='switch'], [role='checkbox'], [role='radio'], [role='option'], [role='menuitem']";
/** Composite widgets that steer with the arrow keys — honoured only for keyboard users who tabbed into them. */
export const ARROW_WIDGET_SELECTOR = "[role='tablist'], [role='radiogroup'], [role='listbox'], [role='menu']";
