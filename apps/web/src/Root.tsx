import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App.js";
import { AuthProvider } from "./context/AuthContext.js";

/** Answers the server already looked up for a page: the query's key and what the API would have replied. */
export type PageData = Array<[key: unknown[], value: unknown]>;

export function newQueryClient(data: PageData) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1 } } });
  for (const [key, value] of data) client.setQueryData(key, value);
  return client;
}

/** Everything inside the router. The browser and the server must draw exactly the same. */
export function Root({ client }: { client: QueryClient }) {
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>
  );
}
