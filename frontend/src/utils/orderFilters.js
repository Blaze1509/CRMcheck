import { parseOrderRemark } from '../components/OrderRemarkDisplay';

const PERSONAL_ORDER_ROLES = ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'];

// The Orders page filter, unchanged. The list itself is now filtered by the server (backend
// services/orderList.ts mirrors this rule and is tested against it); exports still apply it to the full list.
export function orderMatchesPage(o, { user, statusFilter, createdByFilter, searchQuery }) {
  if (PERSONAL_ORDER_ROLES.includes(user?.role) && o.createdBy !== user?.username) return false;
  if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
  if (createdByFilter !== 'ALL' && o.createdBy !== createdByFilter) return false;
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    const inHolds = o.holds?.some(h => h.remark?.toLowerCase().includes(q) || h.heldBy?.toLowerCase().includes(q));
    const match =
      o.salesEntry?.firmName?.toLowerCase().includes(q) ||
      o.salesEntry?.city?.toLowerCase().includes(q) ||
      o.salesEntry?.area?.toLowerCase().includes(q) ||
      o.salesEntry?.gstNo?.toLowerCase().includes(q) ||
      o.salesEntry?.contactPerson1Name?.toLowerCase().includes(q) ||
      o.salesEntry?.contactPerson1Number?.includes(q) ||
      (() => {
        const parsed = parseOrderRemark(o.orderRemark);
        if (parsed) return parsed.items.some(i => i.code.toLowerCase().includes(q) || i.configuration.toLowerCase().includes(q));
        return o.orderRemark?.toLowerCase().includes(q);
      })() ||
      o.calledBy?.toLowerCase().includes(q) ||
      o.createdBy?.toLowerCase().includes(q) ||
      o.status?.toLowerCase().includes(q) ||
      o.billingRemark?.toLowerCase().includes(q) ||
      o.billedBy?.toLowerCase().includes(q) ||
      o.completionRemark?.toLowerCase().includes(q) ||
      o.completedBy?.toLowerCase().includes(q) ||
      inHolds;
    if (!match) return false;
  }
  return true;
}
