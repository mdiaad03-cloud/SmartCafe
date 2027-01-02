import { createContext, useContext } from "react";

// What every dashboard page shares; the defaults let a page render on its own.
export const DashboardContext = createContext({
  cafe: null,
  status: null,
  orders: [],
  loading: false,
  failed: false,
  updateOrder: () => {},
  reloadCafe: () => {},
});

export const useDashboard = () => useContext(DashboardContext);
