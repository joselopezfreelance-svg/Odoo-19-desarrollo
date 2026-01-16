import { test, expect } from "@odoo/hoot";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";
import {
    setupPosEnv,
    getFilledOrder,
    createPaymentLine,
    normalizeFunctionsInObject,
} from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";
import { PaymentScreenPaymentLines } from "@point_of_sale/app/screens/payment_screen/payment_lines/payment_lines";

definePosModels();

test("getPaymentActionState", async () => {
    const store = await setupPosEnv();
    const order = await getFilledOrder(store);
    const card = store.models["pos.payment.method"].get(2);
    const paymentline = createPaymentLine(store, order, card, {
        payment_status: "waitingCustomerAction",
    });
    const comp = await mountWithCleanup(PaymentScreenPaymentLines, {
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

    // Helper
    const normalizeActionState = (state) => {
        state.actions = state.actions.map(normalizeFunctionsInObject);
        return state;
    };

    // Mock vivaApp integration
    store.vivaApp = { isIntegrated: () => true };
    expect(normalizeActionState(comp.getPaymentActionState(paymentline))).toEqual({
        id: "vivacom_continue_app",
        title: "Continue on Viva app",
        actions: [
            {
                id: "vivacom_reset_integration",
                icon: "fa fa-mobile ",
                label: "Reset Integration",
                title: "Reset Integration",
                action: "function",
                classes: "vivacom_reset_integration",
                severity: "danger",
            },
        ],
    });
});
