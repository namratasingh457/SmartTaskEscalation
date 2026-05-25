module.exports = [
"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),
"[project]/src/app/api/v1/escalations/history/route.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "GET",
    ()=>GET
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/server.js [app-route] (ecmascript)");
;
const now = new Date('2026-05-25T10:00:00.000Z');
const daysAgo = (d)=>new Date(now.getTime() - d * 86_400_000).toISOString();
const DUMMY_ESCALATIONS = [
    {
        id: 'esc-001',
        taskId: 'task-2026-0041',
        level: 'L3',
        status: 'open',
        assigneeId: 'alice.chen',
        escalatedToId: 'cto@acme.com',
        reason: 'Payment gateway integration overdue by 6 days — third consecutive miss',
        triggeredAt: daysAgo(6),
        resolvedAt: null,
        createdAt: daysAgo(6)
    },
    {
        id: 'esc-002',
        taskId: 'task-2026-0038',
        level: 'L2',
        status: 'open',
        assigneeId: 'bob.smith',
        escalatedToId: 'eng-manager@acme.com',
        reason: 'Database migration script not reviewed after 4 days',
        triggeredAt: daysAgo(4),
        resolvedAt: null,
        createdAt: daysAgo(4)
    },
    {
        id: 'esc-003',
        taskId: 'task-2026-0035',
        level: 'L1',
        status: 'open',
        assigneeId: 'carol.jones',
        escalatedToId: 'team-lead@acme.com',
        reason: 'API documentation update overdue by 2 days',
        triggeredAt: daysAgo(2),
        resolvedAt: null,
        createdAt: daysAgo(2)
    },
    {
        id: 'esc-004',
        taskId: 'task-2026-0031',
        level: 'L2',
        status: 'acknowledged',
        assigneeId: 'dan.lee',
        escalatedToId: 'eng-manager@acme.com',
        reason: 'Mobile push-notification feature blocked; exceeded SLA by 3 days',
        triggeredAt: daysAgo(5),
        resolvedAt: null,
        createdAt: daysAgo(5)
    },
    {
        id: 'esc-005',
        taskId: 'task-2026-0028',
        level: 'L1',
        status: 'acknowledged',
        assigneeId: 'eve.martin',
        escalatedToId: 'team-lead@acme.com',
        reason: 'Unit test coverage dropped below threshold; task overdue 1 day',
        triggeredAt: daysAgo(1),
        resolvedAt: null,
        createdAt: daysAgo(1)
    },
    {
        id: 'esc-006',
        taskId: 'task-2026-0024',
        level: 'L3',
        status: 'resolved',
        assigneeId: 'frank.wu',
        escalatedToId: 'cto@acme.com',
        reason: 'Production incident: auth service down for 8 hours — SLA breached',
        triggeredAt: daysAgo(10),
        resolvedAt: daysAgo(8),
        createdAt: daysAgo(10)
    },
    {
        id: 'esc-007',
        taskId: 'task-2026-0021',
        level: 'L1',
        status: 'resolved',
        assigneeId: 'grace.kim',
        escalatedToId: 'team-lead@acme.com',
        reason: 'CI pipeline config task missed 2-day deadline',
        triggeredAt: daysAgo(7),
        resolvedAt: daysAgo(6),
        createdAt: daysAgo(7)
    },
    {
        id: 'esc-008',
        taskId: 'task-2026-0018',
        level: 'L2',
        status: 'closed',
        assigneeId: 'henry.park',
        escalatedToId: 'eng-manager@acme.com',
        reason: 'Security audit findings not addressed within 5-day SLA',
        triggeredAt: daysAgo(14),
        resolvedAt: daysAgo(11),
        createdAt: daysAgo(14)
    },
    {
        id: 'esc-009',
        taskId: 'task-2026-0015',
        level: 'L1',
        status: 'closed',
        assigneeId: 'iris.nguyen',
        escalatedToId: 'team-lead@acme.com',
        reason: 'Onboarding checklist overdue by 3 days',
        triggeredAt: daysAgo(12),
        resolvedAt: daysAgo(10),
        createdAt: daysAgo(12)
    },
    {
        id: 'esc-010',
        taskId: 'task-2026-0010',
        level: 'L2',
        status: 'closed',
        assigneeId: 'jack.taylor',
        escalatedToId: 'eng-manager@acme.com',
        reason: 'GDPR compliance task not completed within required window',
        triggeredAt: daysAgo(20),
        resolvedAt: daysAgo(17),
        createdAt: daysAgo(20)
    }
];
async function GET(request) {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get('page') ?? 1));
    const limit = Math.max(1, Math.min(100, Number(searchParams.get('limit') ?? 20)));
    const start = (page - 1) * limit;
    const slice = DUMMY_ESCALATIONS.slice(start, start + limit);
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
        data: slice,
        meta: {
            total: DUMMY_ESCALATIONS.length,
            page,
            limit,
            totalPages: Math.ceil(DUMMY_ESCALATIONS.length / limit)
        }
    });
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__0.i9y_9._.js.map