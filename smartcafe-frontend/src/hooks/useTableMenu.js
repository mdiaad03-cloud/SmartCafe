import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCategories, getMenuItems } from "../services/menuService";
import { getTableByToken, startSession } from "../services/tableService";
import { addToCart, getCart, removeFromCart } from "../services/cartService";
import { createOrder } from "../services/orderService";

import preview from "../data/menuPreview.json";

function countCartItems(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function useTableMenu({
  qrToken,
  session,
  onSaveSession,
  customerName,
  onSaveCustomerName,
  onCartCountChange
}) {
  const navigate = useNavigate();
  const sessionStartRef = useRef({});

  const [status, setStatus] = useState("loading");
  const [categories, setCategories] = useState(preview.categories);
  const [menuItems, setMenuItems] = useState(preview.items);
  const [cartItems, setCartItems] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingItem, setPendingItem] = useState(null);
  const [namePopupOpen, setNamePopupOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const sessionId = session ? session.sessionId : null;
  const tableId = session ? session.tableId : null;

  useEffect(() => {
    let current = true;
    async function loadInitialData() {
      setStatus("loading");

      try {
        const [cats, items] = await Promise.all([getCategories(), getMenuItems()]);
        if (!current) return;

        setCategories(cats);
        setMenuItems(items);

        if (qrToken) {
          let sessionPromise = sessionStartRef.current[qrToken];

          if (!sessionPromise) {
            sessionPromise = (async () => {
              const table = await getTableByToken(qrToken);
              const started = await startSession(table.id);
              const cart = await getCart(started.id);

              return { table, started, cart };
            })();

            sessionStartRef.current[qrToken] = sessionPromise;
          }

          try {
            const { table, started, cart } = await sessionPromise;
            if (!current) return;

            const displayNum = table.number > 0 ? table.number : table.id;

            onSaveSession({
              sessionId: started.id,
              tableId: table.id,
              tableNumber: displayNum,
              qrToken: table.qrToken
            });

            setCartItems(cart);
            onCartCountChange(countCartItems(cart));
          } catch (err) {
            delete sessionStartRef.current[qrToken];
            throw err;
          }
        } else if (sessionId) {
          const cart = await getCart(sessionId);
          if (!current) return;
          setCartItems(cart);
          onCartCountChange(countCartItems(cart));
        }

        setStatus("success");
      } catch (err) {
        if (!current) return;
        if (qrToken && err.response && err.response.status === 404) {
          setStatus("not-found");
          return;
        }

        setErrorMessage("Could not load menu or table session.");
        setStatus("error");
      }
    }

    loadInitialData();
    return () => { current = false; };
  }, [qrToken]);

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    const interval = setInterval(async () => {
      try {
        const cart = await getCart(sessionId);
        setCartItems(cart);
        onCartCountChange(countCartItems(cart));
      } catch {
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [sessionId]);

  async function handleAddToCart(item, explicitName) {
    if (!sessionId) {
      setErrorMessage("Scan a table QR code first to start a shared cart.");
      return;
    }

    const nameToUse = explicitName || customerName;

    if (!nameToUse) {
      setPendingItem(item);
      setNamePopupOpen(true);
      return;
    }

    try {
      await addToCart(sessionId, item.id, 1, "", nameToUse);

      const cart = await getCart(sessionId);
      setCartItems(cart);
      onCartCountChange(countCartItems(cart));
    } catch {
      setErrorMessage("Could not add item to cart.");
    }
  }

  function handleSaveName(name) {
    onSaveCustomerName(name);
    setNamePopupOpen(false);

    if (pendingItem) {
      const itemToAdd = pendingItem;
      setPendingItem(null);
      handleAddToCart(itemToAdd, name);
    }
  }

  async function handleRemoveItem(itemId) {
    try {
      await removeFromCart(itemId);

      const cart = await getCart(sessionId);
      setCartItems(cart);
      onCartCountChange(countCartItems(cart));
    } catch {
      setErrorMessage("Could not remove item.");
    }
  }

  async function handleSendOrder() {
    if (!tableId || cartItems.length === 0) {
      return;
    }

    setSending(true);

    try {
      const order = await createOrder(tableId);

      setCartItems([]);
      onCartCountChange(0);
      navigate(`/order/${order.id}`);
    } catch {
      setErrorMessage("Could not send order.");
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