import { createContext, useContext } from "react";

// Without a provider (isolated components) there is no cafe and nothing is closed.
export const CafeContext = createContext({ cafe: null, missing: false, closed: false });

export const useCafe = () => useContext(CafeContext);
