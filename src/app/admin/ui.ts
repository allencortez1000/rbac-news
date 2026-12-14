/** Class names shared by the admin's forms: the look of the site's inquiry form. */
export const labelClass = 'kicker block text-ink-soft'
/** A text box or a choice on its own, without a label above it (the list of stories' controls). */
export const controlClass =
  'w-full rounded-[2px] border border-field bg-paper-raised px-3.5 text-[16px] text-ink outline-none transition-colors placeholder:text-ink-soft/70 focus-visible:border-ink'
/** A form's text box or choice, under its label. */
export const fieldClass = `mt-2 ${controlClass}`
export const hintClass = 'mt-1.5 text-[13.5px] leading-snug text-ink-soft'
export const panelClass = 'rounded-[3px] border border-rule bg-paper-raised/60 p-5 md:p-6'
export const errorClass = 'rounded-[3px] border-l-4 border-rbac-red bg-paper-raised px-4 py-3 text-[15px] text-ink'
export const noticeClass = 'rounded-[3px] border-l-4 border-ink bg-paper-raised px-4 py-3 text-[15px] text-ink'
/** A button or a link beside OK in the window that says what was done (NoticeDialog): Undo, See it on the site ↗… */
export const noticeButtonClass =
  'inline-flex h-10 items-center rounded-[2px] border border-ink px-4 text-[15px] text-ink transition-colors hover:bg-ink hover:text-white disabled:opacity-60'
/** A small text button, such as "Sign out". */
export const quietButtonClass = 'kicker rounded-[2px] px-2.5 py-2 transition-colors'
