import { test, expect, describe } from "@odoo/hoot";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";
import {
    setupPosEnv,
    getFilledOrder,
    createPaymentLine,
    normalizeFunctionsInObject,
} from "../utils";
import { definePosModels } from "../data/generate_model_definitions";
import { PaymentScreenPaymentLines } from "@point_of_sale/app/screens/payment_screen/payment_lines/payment_lines";

definePosModels();

test("getPaymentActionState", async () => {
    const store = await setupPosEnv();
    const order = await getFilledOrder(store);
    const card = store.models["pos.payment.method"].get(2);
    const paymentline = createPaymentLine(store, order, card);
    const comp = await mountWithCleanup(PaymentScreenPaymentLines, {
        props: {
            paymentLines: [paymentline],
            deleteLine: () => {},
            selectLine: () => {},
            sendForceDone: () => {},
            sendForceCancel: () => {},
            sendPaymentCancel: () => {},
            sendPaymentRequest: () => {},
            sendPaymentReverse: () => {},
            updateSelectedPaymentline: () => {},
            isRefundOrder: false,
        },
    });

    // Helper
    const normalizeActionState = (state) => {
        state.actions = state.actions.map(normalizeFunctionsInObject);
        return state;
    };

    // No status
    const stateNoStatus = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateNoStatus)).toEqual({
        title: "",
        actions: [],
    });

    // pending
    paymentline.payment_status = "pending";
    const statePending = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(statePending)).toEqual({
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

    // retry
    paymentline.payment_status = "retry";
    const stateRetry = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateRetry)).toEqual({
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

    // force_done
    paymentline.payment_status = "force_done";
    const stateForceDone = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateForceDone)).toEqual({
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

    // waitingCustomerAction - terminal - refund
    paymentline.payment_status = "waitingCustomerAction";
    paymentline.payment_method_id.payment_method_type = "terminal";
    comp.props.isRefundOrder = true;
    const stateWaitingCustomerActionTerminal = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateWaitingCustomerActionTerminal)).toEqual({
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

    // waitingCustomerAction - terminal - no refund
    comp.props.isRefundOrder = false;
    const stateWaitingCustomerActionTerminalNoRefund = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateWaitingCustomerActionTerminalNoRefund)).toEqual({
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

    // waitingCustomerAction - external_qr
    paymentline.payment_method_id.payment_method_type = "external_qr";
    const stateWaitingCustomerActionQr = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateWaitingCustomerActionQr)).toEqual({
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

    // identified - external_qr
    paymentline.payment_status = "identified";
    const stateIdentifiedQr = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateIdentifiedQr)).toEqual({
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

    // waiting
    paymentline.payment_status = "waiting";
    const stateWaiting = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateWaiting)).toEqual({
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
            {
                id: "request_force_cancel",
                label: "Force Cancel",
                title: "Force Cancel",
                action: "function",
                classes: "send_force_cancel",
                severity: "danger",
                show: false,
            },
        ],
    });

    // waitingCancel
    paymentline.payment_status = "waitingCancel";
    const stateWaitingCancel = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateWaitingCancel)).toEqual({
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
            {
                id: "request_force_cancel",
                label: "Force Cancel",
                title: "Force Cancel",
                action: "function",
                classes: "send_force_cancel",
                severity: "danger",
                show: true,
            },
        ],
    });

    // waitingCapture
    paymentline.payment_status = "waitingCapture";
    const stateWaitingCapture = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateWaitingCapture)).toEqual({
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
            {
                id: "request_force_cancel",
                label: "Force Cancel",
                title: "Force Cancel",
                action: "function",
                classes: "send_force_cancel",
                severity: "danger",
                show: false,
            },
        ],
    });

    // Reversing
    paymentline.payment_status = "reversing";
    const stateReversing = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateReversing)).toEqual({
        id: "reversing",
        icon: "fa fa-circle-o-notch fa-spin",
        title: "Reversal request sent to terminal",
        actions: [],
    });

    // Done - can be reversed - refund
    paymentline.payment_status = "done";
    paymentline.canBeReversed = true;
    comp.props.isRefundOrder = true;
    const stateDoneRefundCanBeReversed = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateDoneRefundCanBeReversed)).toEqual({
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
                show: true,
            },
        ],
    });

    // Done - cannot be reversed - no refund
    paymentline.canBeReversed = false;
    comp.props.isRefundOrder = false;
    const stateDoneNoRefundCannotBeReversed = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateDoneNoRefundCannotBeReversed)).toEqual({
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
                show: false,
            },
        ],
    });

    // Reversed
    paymentline.payment_status = "reversed";
    const stateReversed = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateReversed)).toEqual({
        id: "reversed",
        title: "Payment reversed",
        actions: [],
    });

    // Refund available
    paymentline.payment_status = null;
    comp.props.isRefundOrder = true;
    card.payment_interface = true;
    const stateRefundAvailable = comp.getPaymentActionState(paymentline);
    expect(normalizeActionState(stateRefundAvailable)).toEqual({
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

describe("show qr code button", () => {
    test("processing qr code", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_method_id.payment_method_type = "external_qr";
        paymentline.qr_code = "https://example.com/qr-code-data";
        paymentline.payment_status = "waitingCustomerAction";

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline .paymentline_show_qr_code").not.toHaveAttribute("disabled");
    });

    test("non-processing qr code", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_method_id.payment_method_type = "external_qr";
        paymentline.qr_code = "https://example.com/qr-code-data";
        paymentline.payment_status = "done";

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline .paymentline_show_qr_code").toHaveAttribute("disabled");
    });

    test("no qr code", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_method_id.payment_method_type = "external_qr";
        paymentline.qr_code = null;
        paymentline.payment_status = "pending";

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline .paymentline_show_qr_code").toHaveAttribute("disabled");
    });

    test("not external qr code", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_method_id.payment_method_type = "none";

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline .paymentline_show_qr_code").toHaveCount(0);
    });
});

describe("spinner or delete button", () => {
    test("not selected and no status", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline i.fa-circle-o-notch.fa-spin").toHaveCount(0);
        expect(".paymentline button.delete-button").toHaveCount(1);
    });

    test("selected but no status", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        order.uiState.selected_paymentline_uuid = paymentline.uuid;

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline i.fa-circle-o-notch.fa-spin").toHaveCount(0);
        expect(".paymentline button.delete-button").toHaveCount(1);
    });

    test("not selected but processing", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_status = "waitingCustomerAction";

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline i.fa-circle-o-notch.fa-spin").toHaveCount(1);
        expect(".paymentline button.delete-button").toHaveCount(0);
    });

    test("not selected and not done", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_status = "pending";

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline i.fa-circle-o-notch.fa-spin").toHaveCount(0);
        expect(".paymentline button.delete-button").toHaveCount(1);
    });

    test("selected and processing", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_status = "waitingCustomerAction";
        order.uiState.selected_paymentline_uuid = paymentline.uuid;

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline i.fa-circle-o-notch.fa-spin").toHaveCount(0);
        expect(".paymentline button.delete-button").toHaveCount(1);
    });

    test("selected and done", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);
        const paymentline = createPaymentLine(store, order, card);

        paymentline.payment_status = "done";
        order.uiState.selected_paymentline_uuid = paymentline.uuid;

        await mountWithCleanup(PaymentScreenPaymentLines, {
            props: {
                paymentLines: [paymentline],
                deleteLine: () => {},
                selectLine: () => {},
                sendForceDone: () => {},
                sendPaymentCancel: () => {},
                sendPaymentRequest: () => {},
                sendPaymentReverse: () => {},
                updateSelectedPaymentline: () => {},
                isRefundOrder: false,
            },
        });
        expect(".paymentline i.fa-circle-o-notch.fa-spin").toHaveCount(0);
        expect(".paymentline button.delete-button").toHaveCount(0);
    });
});
