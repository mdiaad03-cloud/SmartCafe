import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getCategories, getMenuItems } from "../services/menuService";
import { getTableByToken, startSession } from "../services/tableService";
import { addToCart, getCart, removeFromCart } from "../services/cartService";
import { createOrder } from "../services/orderService";

import preview from "../data/menuPreview.json";
import { useI18n } from "../i18n";

function countCartItems(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

// The backend answers 403 when the session token is missing or no longer valid.
// After staff end a session the old token still passes, so match those errors too.
function isSessionEnded(err) {
  const response = err && err.response;
  if (!response) {
    return false;
  }
  const error = response.data && response.data.error;
  return (
    response.status === 403 ||
    (response.status === 400 && error === "session is not active") ||
    (response.status === 404 && error === "session not found")
  );
}


export function useTableMenu({
  qrToken,
  session,
  onSaveSession,
  onClearSession,
  customerName,
  onSaveCustomerName,
  onCartCountChange
}) {
  const navigate = useNavigate();
  // Changes on every navigation, so scanning the same table again restarts the session.
  const { key: locationKey } = useLocation();
  const sessionStartRef = useRef({});

  const [status, setStatus] = useState("loading");
  const [categories, setCategories] = useState(preview.categories);
  const [menuItems, setMenuItems] = useState(preview.items);
  const [cartItems, setCartItems] = useState([]);
  // Kept as {key, raw} so switching language retranslates it.
  const [error, setError] = useState(null);
  const { errorText } = useI18n();
  const errorMessage = error ? errorText(error.raw, error.key, menuItems) : "";
  const [pendingItem, setPendingItem] = useState(null);
  const [namePopupOpen, setNamePopupOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const sessionId = session ? session.sessionId : null;
  const tableId = session ? session.tableId : null;

  function showCart(cart) {
    setCartItems(cart);
    onCartCountChange(countCartItems(cart));
  }

  function expireSession() {
    sessionStartRef.current = {};
    if (onClearSession) {
      onClearSession();
    }
    setPendingItem(null);
    setNamePopupOpen(false);
    showCart([]);
    setError({ key: "error.sessionEnded" });
  }

  function handleCartError(err, key) {
    if (isSessionEnded(err)) {
      expireSession();
      return;
    }
    setError({ key, raw: err?.response?.data?.error });
  }

  useEffect(() => {
    let current = true;

    // An ended session still leaves the menu browsable, so it is not a load failure.
    async function loadCart(id) {
      try {
        const cart = await getCart(id);
        if (current) showCart(cart);
      } catch (err) {
        if (!isSessionEnded(err)) throw err;
        if (current) expireSession();
      }
    }

    async function loadInitialData() {
      setStatus("loading");

      try {
        const [cats, items] = await Promise.all([getCategories(), getMenuItems()]);
        if (!current) return;

        setCategories(cats);
        setMenuItems(items);

        if (qrToken) {
          // One start per navigation, even when StrictMode runs this effect twice.
          const startKey = `${qrToken}:${locationKey}`;
          let sessionPromise = sessionStartRef.current[startKey];

          if (!sessionPromise) {
            sessionPromise = (async () => {
              const table = await getTableByToken(qrToken);
              const started = await startSession(qrToken);

              return { table, started };
            })();

            sessionStartRef.current[startKey] = sessionPromise;
          }

          try {
            const { table, started } = await sessionPromise;
            if (!current) return;

            const displayNum = table.number > 0 ? table.number : table.id;

            // Saved before loading the cart: the API client reads the token from storage.
            onSaveSession({
              sessionId: started.id,
              sessionToken: started.sessionToken,
              tableId: table.id,
              tableNumber: displayNum,
              qrToken
            });
            setError(null);

            await loadCart(started.id);
          } catch (err) {
            delete sessionStartRef.current[startKey];
            throw err;
          }
        } else if (sessionId) {
          await loadCart(sessionId);
        }

        if (!current) return;
        // A later attempt can succeed without a page reload.
        setError((previous) => (previous?.key === "error.loadMenu" ? null : previous));
        setStatus("success");
      } catch (err) {
        if (!current) return;
        if (qrToken && err.response && err.response.status === 404) {
          setStatus("not-found");
          return;
        }

        setError({ key: "error.loadMenu" });
        setStatus("error");
      }
    }

    loadInitialData();
    return () => { current = false; };
  }, [qrToken, locationKey]);

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    let current = true;
    const interval = setInterval(async () => {
      try {
        const cart = await getCart(sessionId);
        if (current) showCart(cart);
      } catch (err) {
        // Network hiccups stay silent; the next poll tries again.
        if (current && isSessionEnded(err)) expireSession();
      }
    }, 3000);

    return () => {
      current = false;
      clearInterval(interval);
    };
  }, [sessionId]);

  async function handleAddToCart(item, note = "", explicitName) {
    if (!sessionId) {
      setError({ key: "error.scanFirst" });
      return;
    }

    const nameToUse = explicitName || customerName;

    if (!nameToUse) {
      setPendingItem({ item, note });
      setNamePopupOpen(true);
      return;
    }

    try {
      await addToCart(sessionId, item.id, 1, note, nameToUse);

      showCart(await getCart(sessionId));
      setError(null);
    } catch (err) {
      handleCartError(err, "error.addItem");
    }
  }

  function handleSaveName(name) {
    onSaveCustomerName(name);
    setNamePopupOpen(false);

    if (pendingItem) {
      const { item, note } = pendingItem;
      setPendingItem(null);
      handleAddToCart(item, note, name);
    }
  }

  async function handleRemoveItem(itemId) {
    try {
      await removeFromCart(itemId);

      showCart(await getCart(sessionId));
      setError(null);
    } catch (err) {
      handleCartError(err, "error.removeItem");
    }
  }

  async function handleSendOrder() {
    if (!tableId || cartItems.length === 0) {
      return;
    }

    setSending(true);

    try {
      const order = await createOrder(tableId);

      showCart([]);
      setError(null);
      navigate(`/order/${order.id}`);
    } catch (err) {
      handleCartError(err, "error.sendOrder");
    } finally {
      setSending(false);
    }
  }

  return {
    status,
    categories,
    menuItems,
    cartItems,
    errorMessage,
    namePopupOpen,
    setNamePopupOpen,
    sending,
    handleAddToCart,
    handleSaveName,
    handleRemoveItem,
    handleSendOrder
  };
}