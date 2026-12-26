import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import { initDb } from "./services/db";
import "./index.css";

// Seed the local database on first run, then start the app.
initDb()
  .catch((error) => console.error("Could not initialise local data:", error))
  .finally(() => {
    ReactDOM.createRoot(document.getElementById("root")).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  });
