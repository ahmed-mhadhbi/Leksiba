# Leksiba

Tunisia's Smart Motorcycle Marketplace. Leksiba is a premium React MVP for browsing, comparing, favoriting, and listing motorcycles from trusted stores and private sellers.

## Stack

- React + TypeScript + Vite
- Tailwind CSS v4
- Framer Motion
- Three.js with React Three Fiber and Drei
- Lucide React icons
- Mock data and localStorage persistence

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The current dev command can also be run with an explicit host and port:

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

## Validate

```bash
npm run lint
npm run build
```

## Project Structure

- `src/App.tsx` contains the page views, reusable UI sections, marketplace filters, 3D hero, compare tray, sell form, and local interactions.
- `src/data/mockData.ts` contains motorcycles, Tunisian cities, brands, categories, and dealer mock data.
- `src/hooks/useLocalStorage.ts` stores favorites, recently viewed bikes, and submitted mock listings.
- `src/types.ts` defines the marketplace data contracts so the app can later connect cleanly to an API.
- `src/index.css` defines Tailwind imports, shared UI classes, and the stylized motorcycle artwork used across listing cards.

## MVP Notes

Submitted listings, favorites, and recently viewed motorcycles are saved in browser localStorage. There is no backend yet, but the typed data model is shaped to be swapped for API calls later.

Listing and dealer images now use local files in `public/images/bikes`. The 3D showroom loads GLB assets from `public/models`, with graceful fallbacks for optional model files that are not present in the workspace.
