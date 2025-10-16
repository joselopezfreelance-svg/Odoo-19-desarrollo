import { test, expect, describe } from "@odoo/hoot";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";
import { setupPosEnv } from "../utils";
import { definePosModels } from "../data/generate_model_definitions";
import { PaymentScreenPaymentLines } from "@point_of_sale/app/screens/payment_screen/payment_lines/payment_lines";

definePosModels();

describe("getPaymentActionState", () => {
    const setup = async (payment_status, isRefundOrder = false) => {
        const store = await setupPosEnv();
        const pm = store.models["pos.payment.method"].getFirst();
        const pl = store.models["pos.payment"].create({
            payment_method_id: pm.id,
            amount: 10,
            payment_status,
        });
        const comp = await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [pl],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder,
            },
        });

        return { comp, pl, pm };
    };

    test("pending", async () => {
        const { comp, pl } = await setup("pending");
        const state = comp.getPaymentActionState(pl);
        state.actions = state.actions.map((action) => ({
            ...action,
            action: typeof action.action,
        }));
        expect(state).toEqual({
            id: "pending",
            title: "Payment request pending",
            actions: [
                {
                    id: "pending_send",
                    label: "Send",
                    title: "Send Payment Request",
                    action: "function",
                    classes: "send_payment_request",
                    severity: "primary",
                },
            ],
        });
    });

    test("retry", async () => {
        const { comp, pl } = await setup("retry");
        const state = comp.getPaymentActionState(pl);
        state.actions = state.actions.map((action) => ({
            ...action,
            action: typeof action.action,
        }));
        expect(state).toEqual({
            id: "retry",
            title: "Transaction cancelled",
            actions: [
                {
                    id: "retry_send",
                    label: "Retry",
                    title: "Send Payment Request",
                    action: "function",
                    classes: "send_payment_request",
                    severity: "primary",
                },
            ],
        });
    });

    test("force_done", async () => {
        const { comp, pl } = await setup("force_done");
        const state = comp.getPaymentActionState(pl);
        state.actions = state.actions.map((action) => ({
            ...action,
            action: typeof action.action,
        }));
        expect(state).toEqual({
            id: "force_done",
            title: "Connection error",
            actions: [
                {
                    id: "force_done",
                    label: "Force done",
                    title: "Force Done",
                    action: "function",
                    classes: "send_force_done",
                    severity: "warning",
                },
            ],
        });
    });

    describe("waitingCustomerAction / identified", () => {
        describe("terminal", () => {
            test("no refund", async () => {
                const { comp, pl, pm } = await setup("waitingCustomerAction", false);
                pm.payment_method_type = "terminal";
                pm.payment_provider = "test_provider";
                const state = comp.getPaymentActionState(pl);
                state.actions = state.actions.map((action) => ({
                    ...action,
                    action: typeof action.action,
                }));
                expect(state).toEqual({
                    id: "waiting_customer_action",
                    icon: "fa fa-circle-o-notch fa-spin",
                    title: "Waiting for card",
                    actions: [
                        {
                            id: "waiting_force_done",
                            label: "Force done",
                            title: "Force Done",
                            action: "function",
                            classes: "send_force_done",
                            severity: "warning",
                        },
                        {
                            id: "waiting_cancel",
                            label: "Cancel",
                            title: "Cancel Payment Request",
                            action: "function",
                            classes: "send_payment_cancel",
                            severity: "danger",
                            show: true,
                        },
                    ],
                });
            });

            test("refund", async () => {
                const { comp, pl, pm } = await setup("waitingCustomerAction", true);
                pm.payment_method_type = "terminal";
                pm.payment_provider = "test_provider";
                const state = comp.getPaymentActionState(pl);
                state.actions = state.actions.map((action) => ({
                    ...action,
                    action: typeof action.action,
                }));
                expect(state).toEqual({
                    id: "waiting_customer_action",
                    icon: "fa fa-circle-o-notch fa-spin",
                    title: "Refund in process",
                    actions: [
                        {
                            id: "waiting_force_done",
                            label: "Force done",
                            title: "Force Done",
                            action: "function",
                            classes: "send_force_done",
                            severity: "warning",
                        },
                        {
                            id: "waiting_cancel",
                            label: "Cancel",
                            title: "Cancel Payment Request",
                            action: "function",
                            classes: "send_payment_cancel",
                            severity: "danger",
                            show: false,
                        },
                    ],
                });
            });
        });

        describe("external_qr", () => {
            test("waitingCustomerAction", async () => {
                const { comp, pl, pm } = await setup("waitingCustomerAction");
                pm.payment_method_type = "external_qr";
                pm.payment_provider = "test_provider";
                const state = comp.getPaymentActionState(pl);
                state.actions = state.actions.map((action) => ({
                    ...action,
                    action: typeof action.action,
                }));
                expect(state).toEqual({
                    id: "waiting_customer_action",
                    icon: "fa fa-circle-o-notch fa-spin",
                    title: "Waiting for the customer to scan the QR Code",
                    actions: [
                        {
                            id: "waiting_force_done",
                            label: "Force done",
                            title: "Force Done",
                            action: "function",
                            classes: "send_force_done",
                            severity: "warning",
                        },
                        {
                            id: "waiting_cancel",
                            label: "Cancel",
                            title: "Cancel Payment Request",
                            action: "function",
                            classes: "send_payment_cancel",
                            severity: "danger",
                            show: true,
                        },
                    ],
                });
            });
            test("identified", async () => {
                const { comp, pl, pm } = await setup("identified");
                pm.payment_method_type = "external_qr";
                pm.payment_provider = "test_provider";
                const state = comp.getPaymentActionState(pl);
                state.actions = state.actions.map((action) => ({
                    ...action,
                    action: typeof action.action,
                }));
                expect(state).toEqual({
                    id: "waiting_customer_action",
                    icon: "fa fa-circle-o-notch fa-spin",
                    title: "Waiting for the customer to complete the payment",
                    actions: [
                        {
                            id: "waiting_force_done",
                            label: "Force done",
                            title: "Force Done",
                            action: "function",
                            classes: "send_force_done",
                            severity: "warning",
                        },
                        {
                            id: "waiting_cancel",
                            label: "Cancel",
                            title: "Cancel Payment Request",
                            action: "function",
                            classes: "send_payment_cancel",
                            severity: "danger",
                            show: true,
                        },
                    ],
                });
            });
        });
    });

    describe("waiting / waitingCancel / waitingCapture", () => {
        test("waiting", async () => {
            const { comp, pl } = await setup("waiting");
            const state = comp.getPaymentActionState(pl);
            state.actions = state.actions.map((action) => ({
                ...action,
                action: typeof action.action,
            }));
            expect(state).toEqual({
                id: "request_sent",
                icon: "fa fa-circle-o-notch fa-spin",
                title: "Request sent",
                actions: [
                    {
                        id: "request_force_done",
                        label: "Force done",
                        title: "Force Done",
                        action: "function",
                        classes: "send_force_done",
                        severity: "warning",
                        show: true,
                    },
                ],
            });
        });
        test("waitingCancel", async () => {
            const { comp, pl } = await setup("waitingCancel");
            const state = comp.getPaymentActionState(pl);
            state.actions = state.actions.map((action) => ({
                ...action,
                action: typeof action.action,
            }));
            expect(state).toEqual({
                id: "request_sent",
                icon: "fa fa-circle-o-notch fa-spin",
                title: "Request sent",
                actions: [
                    {
                        id: "request_force_done",
                        label: "Force done",
                        title: "Force Done",
                        action: "function",
                        classes: "send_force_done",
                        severity: "warning",
                        show: false,
                    },
                ],
            });
        });
        test("waitingCapture", async () => {
            const { comp, pl } = await setup("waitingCapture");
            const state = comp.getPaymentActionState(pl);
            state.actions = state.actions.map((action) => ({
                ...action,
                action: typeof action.action,
            }));
            expect(state).toEqual({
                id: "request_sent",
                icon: "fa fa-circle-o-notch fa-spin",
                title: "Request sent",
                actions: [
                    {
                        id: "request_force_done",
                        label: "Force done",
                        title: "Force Done",
                        action: "function",
                        classes: "send_force_done",
                        severity: "warning",
                        show: false,
                    },
                ],
            });
        });
    });

    test("reversing", async () => {
        const { comp, pl } = await setup("reversing");
        const state = comp.getPaymentActionState(pl);
        expect(state).toEqual({
            id: "reversing",
            icon: "fa fa-circle-o-notch fa-spin",
            title: "Reversal request sent to terminal",
            actions: [],
        });
    });

    describe("done", () => {
        test("no refund - can be reversed", async () => {
            const { comp, pl } = await setup("done", false);
            pl.canBeReversed = true;
            const state = comp.getPaymentActionState(pl);
            state.actions = state.actions.map((action) => ({
                ...action,
                action: typeof action.action,
            }));
            expect(state).toEqual({
                id: "done",
                title: "Payment Successful",
                actions: [
                    {
                        id: "done_reverse",
                        label: "Reverse",
                        title: "Reverse Payment",
                        action: "function",
                        classes: "send_payment_reversal",
                        severity: "warning",
                        show: true,
                    },
                ],
            });
        });
        test("refund - cannot be reversed", async () => {
            const { comp, pl } = await setup("done", true);
            pl.canBeReversed = false;
            const state = comp.getPaymentActionState(pl);
            state.actions = state.actions.map((action) => ({
                ...action,
                action: typeof action.action,
            }));
            expect(state).toEqual({
                id: "done",
                title: "Refund Successful",
                actions: [
                    {
                        id: "done_reverse",
                        label: "Reverse",
                        title: "Reverse Payment",
                        action: "function",
                        classes: "send_payment_reversal",
                        severity: "warning",
                        show: false,
                    },
                ],
            });
        });
    });

    test("reversed", async () => {
        const { comp, pl } = await setup("reversed");
        const state = comp.getPaymentActionState(pl);
        expect(state).toEqual({
            id: "reversed",
            title: "Payment reversed",
            actions: [],
        });
    });

    test("refund available", async () => {
        const { comp, pl } = await setup(undefined, true);
        pl.payment_method_id.payment_interface = true;
        const state = comp.getPaymentActionState(pl);
        state.actions = state.actions.map((action) => ({
            ...action,
            action: typeof action.action,
        }));
        expect(state).toEqual({
            id: "refund_available",
            title: "Refund available",
            actions: [
                {
                    id: "refund_send",
                    label: "Refund",
                    title: "Send Refund Request",
                    action: "function",
                    classes: "send_refund_request",
                    severity: "primary",
                },
            ],
        });
    });
});
