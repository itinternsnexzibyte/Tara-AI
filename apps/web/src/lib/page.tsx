import React, { lazy } from "react";

export type Page = React.ComponentType & { load: () => Promise<unknown> };

/**
 * A page whose code loads on its own. Unlike plain `lazy`, it shows at once when `load` has already finished,
 * so a page that the server has drawn never flickers while the browser takes it over.
 */
export function page(load: () => Promise<React.ComponentType>): Page {
  let ready: React.ComponentType | undefined;
  const get = async () => (ready ??= await load());
  const Later = lazy(async () => ({ default: await get() }));
  const Shown = () => {
    const Now = ready ?? Later;
    return <Now />;
  };
  return Object.assign(Shown, { load: get });
}
