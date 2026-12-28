import type { PropsWithChildren } from "react";

export function Container({ children }: Readonly<PropsWithChildren>) {
	return <div className="mx-auto w-full max-w-160 px-4">{children}</div>;
}
