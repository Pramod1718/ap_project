import { ViewTransition, type ReactNode } from "react";

export default function RouteTemplate({
  children,
}: Readonly<{ children: ReactNode }>) {
  return <ViewTransition>{children}</ViewTransition>;
}
