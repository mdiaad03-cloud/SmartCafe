import { SERVER_ERRORS } from "../../i18n/serverErrors";

// Backend messages that the owner pages explain in their own words.
const KNOWN = {
  "email already used": "own.err.emailUsed",
  "upgrade your plan": "own.err.upgrade",
  "table number already exists": "own.err.tableExists",
  "table limit reached for your plan": "own.err.tableLimit",
  "table has an active session": "own.err.tableBusy",
  "you can not change your own access": "own.err.ownAccess",
  "user not found": "own.err.userGone",
  "order is cancelled": "own.err.orderCancelled",
  "order already paid": "own.err.orderPaid",
  "paid order can not be cancelled": "own.err.paidCancel",
  "delivered order can not be cancelled": "own.err.deliveredCancel",
};

export const serverMessage = (err) => err?.response?.data?.error || "";

// An i18n key for a failed request, so switching language retranslates it.
export function errorKey(err, fallback = "own.err.generic") {
  const status = err?.response?.status;
  if (err && !err.response) return "own.err.network";
  if (status === 429) return "own.err.tooMany";
  const known = KNOWN[serverMessage(err)] || SERVER_ERRORS[serverMessage(err)];
  if (known) return known;
  return status === 403 ? "own.err.forbidden" : fallback;
}

export const needsUpgrade = (err) => err?.response?.status === 403 && serverMessage(err) === "upgrade your plan";
