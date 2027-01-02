import { useCallback, useState } from "react";
import DashboardOrders from "../components/DashboardOrders/DashboardOrders";
import Checklist from "../components/Dashboard/Checklist";
import PrintSlip from "../components/Dashboard/PrintSlip";
import { useDashboard } from "../components/Dashboard/context";
import { errorKey } from "../components/Dashboard/errors";
import { ErrorNote, PageHead } from "../components/Dashboard/ui";
import { confirmPayment, updateOrderStatus } from "../services/orderService";
import { ADMIN_ROLES, BOOKING_ROLES, hasRole } from "../services/authService";
import { useScreenOn } from "../hooks/useScreenOn";
import { useI18n } from "../i18n";

// The orders board.
function DashboardPage() {
  const { t } = useI18n();
  const { cafe, status, orders, loading, failed, updateOrder } = useDashboard();
  const [error, setError] = useState(null);
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [slip, setSlip] = useState(null);
  useScreenOn();

  async function run(orderId, request) {
    setBusyOrderId(orderId);
    setError(null);
    try {
      updateOrder(await request());
    } catch (err) {
      setError(errorKey(err, "own.orders.actionError"));
    } finally {
      setBusyOrderId(null);
    }
  }

  const closeSlip = useCallback(() => setSlip(null), []);

  return (
    <div>
      <div className="print:hidden">
        <PageHead title={t("own.orders.title")} subtitle={t("own.orders.live")} />
        {hasRole(ADMIN_ROLES) && <Checklist key={cafe?.slug} cafe={cafe} isTrial={Boolean(status?.trial)} hasOrders={orders.length > 0} />}
        <ErrorNote>{error ? t(error) : failed && t("own.orders.loadError")}</ErrorNote>
        {loading ? (
          <p className="text-sm text-muted">{t("own.loading")}</p>
        ) : (
          <DashboardOrders
            orders={orders}
            canManage={hasRole(BOOKING_ROLES)}
            busyOrderId={busyOrderId}
            onStatusChange={(id, next, reason) => run(id, () => updateOrderStatus(id, next, undefined, reason))}
            onConfirmPayment={(id, method) => run(id, () => confirmPayment(id, method))}
            onPrint={(order, kind) => setSlip({ order, kind })}
          />
        )}
      </div>
      {slip && <PrintSlip order={slip.order} kind={slip.kind} cafe={cafe} onDone={closeSlip} />}
    </div>
  );
}

export default DashboardPage;
