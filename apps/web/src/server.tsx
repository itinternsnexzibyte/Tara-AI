import React from "react";
import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import { loadPage } from "./App.js";
import { setSiteOrigin } from "./components/SeoHead.js";
import { newQueryClient, Root, type PageData } from "./Root.js";

const TIMEOUT_MS = 3000;

/** Draws one public page for the API to put in the HTML it sends (apps/api/src/website.ts). */
export async function renderPage(url: string, data: PageData, origin: string): Promise<string> {
  setSiteOrigin(origin);
  await loadPage(new URL(url, origin).pathname);
  const client = newQueryClient(data);
  try {
    return await new Promise<string>((resolve, reject) => {
      const chunks: Buffer[] = [];
      const out = new Writable({
        write(chunk: Buffer, _encoding, done) {
          chunks.push(chunk);
          done();
        },
        final(done) {
          resolve(Buffer.concat(chunks).toString("utf8"));
          done();
        },
      });
      const stream = renderToPipeableStream(
        <React.StrictMode>
          <StaticRouter location={url}>
            <Root client={client} />
          </StaticRouter>
        </React.StrictMode>,
        {
          // One piece of HTML that is complete without any script
          progressiveChunkSize: Number.POSITIVE_INFINITY,
          onAllReady: () => {
            clearTimeout(timer);
            stream.pipe(out);
          },
          onError: (err) => {
            clearTimeout(timer);
            reject(err as Error);
          },
        }
      );
      const timer = setTimeout(() => stream.abort(new Error("The page took too long to draw.")), TIMEOUT_MS);
    });
  } finally {
    client.clear();
  }
}
