export interface SessionUser {
    id: number;
    username: string;
    role: string;
    brandName?: string;
}
export const ORDER_READ_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'];
export const ORDER_WRITE_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_ADMIN'];
export function orderScope(user: SessionUser) {
    if (['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user.role)) return { createdById: user.id };
    if (user.role === 'COMPANY_BASED_ACCESS') return user.brandName ? { brandName: user.brandName } : { id: -1 };
    return ORDER_WRITE_ROLES.includes(user.role) ? {} : { id: -1 };
}
export function canCancelOrder(user: SessionUser, order: { createdById: number | null }) {
    return ORDER_WRITE_ROLES.includes(user.role) ||
        (['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user.role) && order.createdById === user.id);
}
export function canReceiveEvent(user: SessionUser, event: string, data: any): boolean {
    if (event.startsWith('user_')) return ['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT'].includes(user.role);
    if (event === 'notification_created') return data.userId === user.username;
    if (event.startsWith('order_')) {
        if (!ORDER_READ_ROLES.includes(user.role)) return false;
        if (user.role === 'COMPANY_BASED_ACCESS') return !!user.brandName && data.brandName === user.brandName;
        if (['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user.role)) return data.createdById === user.id;
        return true;
    }
    if (event.startsWith('sales_')) return ['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'].includes(user.role);
    if (event === 'calls_bulk_deleted' || event === 'services_bulk_deleted') return ['HOST', 'ADMIN', 'ENGINEER'].includes(user.role);
    if (event.startsWith('call_') || event.startsWith('dc_')) {
        return ['HOST', 'ADMIN'].includes(user.role) ||
            (user.role === 'ENGINEER' && (data.createdBy === user.username || data.assignedTo === user.username));
    }
    if (event.startsWith('service_') && !event.startsWith('service_category_')) return ['HOST', 'ADMIN', 'ENGINEER'].includes(user.role);
    if (event === 'customer_updated') return ['HOST', 'ADMIN', 'ENGINEER'].includes(user.role);
    return /^(city|area|category|service_category|brand|location)_(created|updated|deleted)$/.test(event);
}
