import { useCallback, useEffect, useRef, useState } from "react";
import { getOrders } from "../../services/orderService";
import { getServiceRequests } from "../../services/serviceRequestService";
import { acknowledge, diffOrders, emptyMemory, unacked, waitingCount } from "./alerts";
import { alarm, chime } from "./sound";
import { startTicker } from "./ticker";
import { useI18n } from "../../i18n";

export const POLL_MS = 4000;
const ALARM_MS = 2500;

// Today's orders and open service requests for the whole dashboard, with the alerts.
// The board is not redrawn while the tab is hidden, but sounds and the title keep working.
export function useLiveOrders() {
  const { t, lang } = useI18n();
  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [ringing, setRinging] = useState([]);
  const [waiting, setWaiting] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const memory = useRef(emptyMemory());
  const latest = useRef({ orders: [], requests: [] });
  // Bumped by every local change so an older poll answer can not undo it.
  const version = useRef(0);
  const busy = useRef(false);

  const publish = useCallback((draw) => {
    const { orders: list, requests: open } = latest.current;
    setRinging(unacked(open, memory.current));
    setWaiting(waitingCount(list, open));
    if (draw) {
      setOrders(list);
      setRequests(open);
    }
  }, []);

  const refresh = useCallback(
    async (signal) => {
      if (busy.current) return;
      busy.current = true;
      const started = version.current;
      const [list, open] = await Promise.allSettled([getOrders(signal), getServiceRequests(signal)]);
      busy.current = false;
      if (signal?.aborted || started !== version.current) return;

      if (list.status === "fulfilled" && Array.isArray(list.value)) {
        latest.current = { ...latest.current, orders: list.value };
        const diff = diffOrders(list.value, memory.current);
        memory.current = diff.memory;
        if (diff.fresh.length) chime(diff.fresh.length);
      }
      if (open.status === "fulfilled" && Array.isArray(open.value)) {
        latest.current = { ...latest.current, requests: open.value };
      }

      setFailed(list.status === "rejected");
      setLoading(false);
      publish(!document.hidden);
    },
    [publish]
  );

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal);
    const stop = startTicker(() => refresh(controller.signal), POLL_MS);
    const onVisible = () => {
      if (!document.hidden) {
        publish(true);
        refresh(controller.signal);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      busy.current = false;
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, publish]);

  const isRinging = ringing.length > 0;
  useEffect(() => {
    if (!isRinging) return undefined;
    alarm();
    const timer = setInterval(alarm, ALARM_MS);
    return () => clearInterval(timer);
  }, [isRinging]);

  useEffect(() => {
    const base = t("doc.title");
    document.title = waiting ? `(${waiting}) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [waiting, t, lang]);

  const updateOrder = useCallback(
    (updated) => {
      version.current += 1;
      latest.current = {
        ...latest.current,
        orders: latest.current.orders.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
      };
      publish(true);
    },
    [publish]
  );

  const removeRequest = useCallback(
    (id) => {
      version.current += 1;
      latest.current = { ...latest.current, requests: latest.current.requests.filter((r) => r.id !== id) };
      publish(true);
    },
    [publish]
  );

  const silence = useCallback(() => {
    memory.current = acknowledge(latest.current.requests, memory.current);
    publish(false);
  }, [publish]);

  return { orders, requests, ringing, loading, failed, updateOrder, removeRequest, silence };
}
