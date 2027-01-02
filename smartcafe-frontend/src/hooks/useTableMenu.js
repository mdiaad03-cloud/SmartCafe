import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getCategories, getMenuItems } from "../services/menuService";
import { getTableByToken, startSession } from "../services/tableService";
import { addToCart, getCart, removeFromCart, updateCartItem } from "../services/cartService";
import { createOrder } from "../services/orderService";
import { rememberCafeSlug } from "../utils/guestSession";
import { useI18n } from "../i18n";

function countCartItems(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

// The backend answers 403 when the session token is missing or no longer valid.
// After staff end a session the old token still passes, so match those errors too.
export function isSessionEnded(err) {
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
  slug,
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
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [cartItems, setCartItems] = useState([]);
  // Kept as {key, raw} so switching language retranslates it.
  const [error, setError] = useState(null);
  const { errorText } = useI18n();
  const errorMessage = error ? errorText(error.raw, error.key, menuItems) : "";
  const [pending, setPending] = useState(null);
  const [namePopupOpen, setNamePopupOpen] = useState(false);
  const [sending, setSending] = useState(false);

  // A read-only menu (/c/:slug) has no cart.
  const sessionToken = !slug && session ? session.sessionToken : null;

  function showCart(cart) {
    setCartItems(cart);
    onCartCountChange?.(countCartItems(cart));
  }

  function expireSession() {
    sessionStartRef.current = {};
    onClearSession?.();
    setPending(null);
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

  async function refreshCart() {
    showCart(await getCart());
    setError(null);
  }

  useEffect(() => {
    let current = true;

    // An ended session still leaves the menu browsable, so it is not a load failure.
    async function loadCart() {
      try {
        const cart = await getCart();
        if (current) showCart(cart);
      } catch (err) {
        if (!isSessionEnded(err)) throw err;
        if (current) expireSession();
      }
    }

    // Returns false when no session was started, so there is no menu to load here.
    async function openTable() {
      // One start per navigation, even when StrictMode runs this effect twice.
      const startKey = `${qrToken}:${locationKey}`;
      let sessionPromise = sessionStartRef.current[startKey];

      if (!sessionPromise) {
        sessionPromise = (async () => {
          const table = await getTableByToken(qrToken);
          try {
            return { table, started: await startSession(qrToken) };
          } catch (err) {
            // A cafe that is not taking orders still shows its menu.
            if (err?.response?.status === 423) return { table, started: null };
            throw err;
          }
        })();
        sessionStartRef.current[startKey] = sessionPromise;
      }

      try {
        const { table, started } = await sessionPromise;
        if (!current) return false;

        if (!started) {
          delete sessionStartRef.current[startKey];
          // Another table's session must not stay behind the scanned one.
          onClearSession?.();
          const tableSlug = table.cafeSlug;
          if (tableSlug) {
            // Its read-only menu, with its own name and the closed banner.
            rememberCafeSlug(tableSlug);
            navigate(`/c/${encodeURIComponent(tableSlug)}`, { replace: true });
          }
          return false;
        }

        // Saved before loading the menu and cart: the API client reads it from storage.
        onSaveSession({
          sessionId: started.id,
          sessionToken: started.sessionToken,
          tableId: table.id,
          tableNumber: table.number > 0 ? table.number : table.id,
          cafe: started.cafe,
          qrToken
        });
        setError(null);
        return true;
      } catch (err) {
        delete sessionStartRef.current[startKey];
        throw err;
      }
    }

    async function loadInitialData() {
      setStatus("loading");

      try {
        const knowsCafe = qrToken ? await openTable() : true;
        if (!current) return;

        // Once the cafe is known, the cart can load alongside both menu requests.
        const [cats, items] = knowsCafe ? await Promise.all([
          getCategories(),
          getMenuItems(),
          (qrToken || sessionToken) ? loadCart() : null,
        ]) : [[], []];
        if (!current) return;

        setCategories(cats);
        setMenuItems(items);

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
  }, [qrToken, slug, locationKey]);

  useEffect(() => {
    if (!sessionToken) {
      return;
    }

    let current = true;
    const interval = setInterval(async () => {
      try {
        const cart = await getCart();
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
  }, [sessionToken]);

  // `extra` is {quantity, choiceIds} from the options sheet.
  async function handleAddToCart(item, note = "", extra, explicitName) {
    if (!sessionToken) {
      setError({ key: "error.scanFirst" });
      return;
    }

    const nameToUse = explicitName || customerName;

    if (!nameToUse) {
      setPending({ item, note, extra });
      setNamePopupOpen(true);
      return;
    }

    try {
      await addToCart({ menuItemId: item.id, quantity: 1, note, addedBy: nameToUse, choiceIds: [], ...extra });
      await refreshCart();
    } catch (err) {
      handleCartError(err, "error.addItem");
    }
  }

  function handleSaveName(name) {
    onSaveCustomerName(name);
    setNamePopupOpen(false);

    if (pending) {
      const { item, note, extra } = pending;
      setPending(null);
      handleAddToCart(item, note, extra, name);
    }
  }

  async function handleUpdateQuantity(itemId, quantity) {
    try {
      await updateCartItem(itemId, quantity);
      await refreshCart();
    } catch (err) {
      handleCartError(err, "error.updateItem");
    }
  }

  async function handleRemoveItem(itemId) {
    try {
      await removeFromCart(itemId);
      await refreshCart();
    } catch (err) {
      handleCartError(err, "error.removeItem");
    }
  }

  async function handleSendOrder() {
    if (!sessionToken || cartItems.length === 0) {
      return;
    }

    setSending(true);

    try {
      const order = await createOrder();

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
    handleUpdateQuantity,
    handleRemoveItem,
    handleSendOrder
  };
}
