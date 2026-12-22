import type { ReactNode } from "react";

type Props = { slides: boolean; children: ReactNode };

/** The phone's own navigator slides the pages. Only the browser build needs PageSlide.web.tsx. */
export function PageSlide({ children }: Props) {
  return children;
}
