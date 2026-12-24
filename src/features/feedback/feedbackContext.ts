import { createContext, useContext, useEffect } from 'react';

/**
 * The Feedback button floats in the bottom corner of every page. Screens with a message box
 * down there (Chat, group chats) hide it while they are shown, so it never covers the Send
 * button; the Feedback link in the page footer still works there. App.tsx provides this.
 */
export const FeedbackButtonContext = createContext<(change: 1 | -1) => void>(() => undefined);

/** Hides the floating Feedback button while the calling component is on screen. */
export function useHideFeedbackButton(): void {
  const change = useContext(FeedbackButtonContext);
  useEffect(() => {
    change(1);
    return () => change(-1);
  }, [change]);
}

/** Put inside a screen with a message box at the bottom: the floating Feedback button hides while it is shown. */
export function HideFeedbackButton(): null {
  useHideFeedbackButton();
  return null;
}
