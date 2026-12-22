/** Keeps forms and detail screens in a phone-width column on wide screens. */
export function NarrowPage({ children }: { children: React.ReactNode }) {
  return <div className="flex w-full flex-1 flex-col gap-6 lg:mx-auto lg:max-w-xl">{children}</div>;
}
