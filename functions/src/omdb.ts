import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";

const omdbApiKey = defineSecret("OMDB_API_KEY");

export const omdbSearch = onCall(
  { secrets: [omdbApiKey], region: "southamerica-east1" },
  async (request) => {
    const query = request.data.query;
    const exactTitle = request.data.exactTitle;
    if (!query && !exactTitle) {
      throw new HttpsError("invalid-argument", "The function must be called with a 'query' or 'exactTitle' argument.");
    }

    try {
      const apiKey = omdbApiKey.value();
      const url = exactTitle
        ? `https://www.omdbapi.com/?apikey=${apiKey}&t=${encodeURIComponent(exactTitle)}`
        : `https://www.omdbapi.com/?apikey=${apiKey}&s=${encodeURIComponent(query)}`;
      const res = await fetch(url);
      if (!res.ok) {
         throw new Error(`OMDb API error: ${res.status}`);
      }
      const data = await res.json();
      return data;
    } catch (error: any) {
      throw new HttpsError("internal", error.message);
    }
  }
);
